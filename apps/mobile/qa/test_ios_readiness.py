import contextlib
import io
import json
import subprocess
import unittest
from types import SimpleNamespace

import ios_readiness as qa

ID="11111111-1111-4111-8111-111111111111"
OTHER="22222222-2222-4222-8222-222222222222"

class FakeRun:
    def __init__(self,states,fail=None):
        self.states=iter(states)
        self.fail=fail
        self.calls=[]
    def __call__(self,args,**kw):
        self.calls.append((args,kw))
        command=args[2]
        if command==self.fail:
            raise subprocess.TimeoutExpired(args,kw['timeout'])
        if command=="list":
            state=next(self.states)
            if isinstance(state, BaseException): raise state
            if isinstance(state, dict): return SimpleNamespace(stdout=json.dumps(state))
            return SimpleNamespace(stdout=json.dumps({"devices":{"iOS": [
                {"udid":ID,"state":state,"isAvailable":True},
                {"udid":OTHER,"state":"Booted","isAvailable":True}
            ]}}))
        return SimpleNamespace(returncode=0)

class ReadinessTests(unittest.TestCase):
    def setUp(self):
        self.output=contextlib.redirect_stdout(io.StringIO())
        self.output.__enter__()
        self.addCleanup(self.output.__exit__,None,None,None)
    def commands(self,run):return [c[0][2] for c in run.calls]
    def test_preboot_serializes_before_build_and_verifies_only_selected_device(self):
        r=FakeRun(["Shutdown","Booted"])
        qa.preboot(ID,r)
        self.assertEqual(self.commands(r),["list","boot","bootstatus","list"])
        self.assertEqual(r.calls[2][0],["xcrun","simctl","bootstatus",ID])
        self.assertEqual(r.calls[2][1]["timeout"],360)
    def test_initial_timeout_never_reboots_or_installs(self):
        r=FakeRun(["Shutdown"],fail="bootstatus")
        with self.assertRaisesRegex(qa.ReadinessError,"initial-readiness: timed out"):
            qa.preboot(ID,r)
        self.assertEqual(self.commands(r),["list","boot","bootstatus"])
    def test_wrong_state_even_if_another_device_booted(self):
        r=FakeRun(["Shutdown"])
        with self.assertRaisesRegex(qa.ReadinessError,"Expected Booted"):
            qa.install_launch(ID,"/tmp/GoWay.app",r)
        self.assertEqual(self.commands(r),["list"])
    def test_post_build_recheck_install_then_launch_exact_selected(self):
        r=FakeRun(["Booted","Booted"])
        qa.install_launch(ID,"/tmp/GoWay.app",r)
        self.assertEqual(self.commands(r),["list","bootstatus","list","install","launch"])
        self.assertEqual(r.calls[1][1]["timeout"],90)
        self.assertEqual(r.calls[-1][0],["xcrun","simctl","launch",ID,qa.BUNDLE])
    def test_post_build_readiness_failure_no_install(self):
        r=FakeRun(["Booted"],fail="bootstatus")
        with self.assertRaisesRegex(qa.ReadinessError,"post-build-readiness"):
            qa.install_launch(ID,"/tmp/GoWay.app",r)
        self.assertEqual(self.commands(r),["list","bootstatus"])
    def test_install_timeout_never_launches(self):
        r=FakeRun(["Booted","Booted"],fail="install")
        with self.assertRaisesRegex(qa.ReadinessError,"install: timed out"):
            qa.install_launch(ID,"/tmp/GoWay.app",r)
        self.assertEqual(self.commands(r),["list","bootstatus","list","install"])
    def test_launch_failure_is_distinct_from_install(self):
        def fail_launch(args,**kw):
            if args[2]=="launch":raise subprocess.CalledProcessError(7,args)
            return r(args,**kw)
        r=FakeRun(["Booted","Booted"])
        with self.assertRaisesRegex(qa.ReadinessError,"cold-launch: simctl exited 7"):
            qa.install_launch(ID,"/tmp/GoWay.app",fail_launch)
        self.assertEqual(self.commands(r),["list","bootstatus","list","install"])
    def test_shutdown_only_selected_or_no_op(self):
        r=FakeRun(["Booted"]);qa.shutdown(ID,r)
        self.assertEqual(r.calls[-1][0],["xcrun","simctl","shutdown",ID])
        s=FakeRun(["Shutdown"]);qa.shutdown(ID,s)
        self.assertEqual(self.commands(s),["list"])
    def test_initial_inventory_timeout_recovers_once_without_reboot(self):
        r=FakeRun(["Shutdown",subprocess.TimeoutExpired("list",20),"Booted"])
        qa.preboot(ID,r)
        self.assertEqual(self.commands(r),["list","boot","bootstatus","list","list"])
        self.assertEqual([r.calls[i][1]["timeout"] for i in (3,4)],[20,30])
        self.assertEqual(r.calls[3][0],r.calls[4][0])
    def test_retry_timeout_is_bounded_and_does_not_install(self):
        r=FakeRun(["Booted",subprocess.TimeoutExpired("list",20),subprocess.TimeoutExpired("list",30)])
        with self.assertRaisesRegex(qa.InventoryTimeout,"after-post-build-readiness-inventory-retry"):
            qa.install_launch(ID,"/tmp/GoWay.app",r)
        self.assertEqual(self.commands(r),["list","bootstatus","list","list"])
    def test_query_error_not_retried(self):
        r=FakeRun(["Booted",subprocess.CalledProcessError(1,"list")])
        with self.assertRaisesRegex(qa.ReadinessError,"simctl exited 1"):
            qa.install_launch(ID,"/tmp/GoWay.app",r)
        self.assertEqual(self.commands(r),["list","bootstatus","list"])
    def test_retry_wrong_selected_state_never_installs(self):
        r=FakeRun(["Booted",subprocess.TimeoutExpired("list",20),"Shutdown"])
        with self.assertRaisesRegex(qa.ReadinessError,"Expected Booted"):
            qa.install_launch(ID,"/tmp/GoWay.app",r)
        self.assertEqual(self.commands(r),["list","bootstatus","list","list"])
    def test_unavailable_duplicate_malformed_not_retried(self):
        good={"udid":ID,"state":"Booted","isAvailable":True}
        for inventory in ({"devices":[]},{"devices":{"iOS":[good,good]}},
                          {"devices":{"iOS":[{**good,"isAvailable":False}]}},
                          {"devices":{"iOS":[{**good,"state":"unexpected"}]}}):
            r=FakeRun(["Booted",inventory])
            with self.assertRaises(qa.ReadinessError):
                qa.install_launch(ID,"/tmp/GoWay.app",r)
            self.assertEqual(self.commands(r),["list","bootstatus","list"])
    def test_preboot_timeout_never_attempts_boot(self):
        r=FakeRun([subprocess.TimeoutExpired("list",20)])
        with self.assertRaisesRegex(qa.InventoryTimeout,"before-boot-inventory"):
            qa.preboot(ID,r)
        self.assertEqual(self.commands(r),["list"])
    def test_uuid_never_accepts_all_or_booted(self):
        for value in ["all","booted","a"*36]:
            with self.assertRaises(qa.ReadinessError):qa.validate_udid(value)
        self.assertEqual(qa.validate_udid(ID),ID)

if __name__=="__main__":unittest.main()
