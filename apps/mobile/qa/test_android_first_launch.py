"""Offline unit tests for the first-launch selectors and sanitized diagnostic."""
import unittest
from xml.etree import ElementTree

from android_first_launch import controller_summary, deny_button


class PromptTests(unittest.TestCase):
    def test_allowed_resource_and_no_private_text(self):
        root = ElementTree.fromstring("""
            <hierarchy>
              <node package="com.google.android.permissioncontroller"
                resource-id="com.google.android.permissioncontroller:id/permission_deny_button"
                enabled="true" clickable="true" bounds="[30,300][690,400]"
                text="fixture-private-text" content-desc="fixture-private-description"/>
              <node package="dev.goway.pilot"
                resource-id="com.google.android.permissioncontroller:id/permission_deny_button"
                enabled="true" clickable="true" bounds="[30,100][690,200]"/>
              <node package="com.google.android.permissioncontroller"
                resource-id="com.google.android.permissioncontroller:id/permission_allow_button"
                enabled="true" clickable="true" bounds="[30,450][690,550]"/>
            </hierarchy>""")
        self.assertEqual(deny_button(root), (360, 350))
        self.assertEqual(controller_summary(root), [
            ("com.google.android.permissioncontroller:id/permission_deny_button", True, True, True),
            ("com.google.android.permissioncontroller:id/permission_allow_button", True, True, True),
        ])

    def test_no_denial_when_disabled_or_outside_viewport(self):
        root = ElementTree.fromstring("""
            <hierarchy>
              <node package="com.android.permissioncontroller"
                resource-id="com.android.permissioncontroller:id/permission_deny_button"
                enabled="false" bounds="[30,300][690,400]"/>
              <node package="com.android.permissioncontroller"
                resource-id="com.android.permissioncontroller:id/permission_deny_and_dont_ask_again_button"
                enabled="true" bounds="[1,1][10,10]"/>
              <node package="com.android.permissioncontroller"
                resource-id="com.android.permissioncontroller:id/not valid"/>
            </hierarchy>""")
        self.assertIsNone(deny_button(root))
        self.assertEqual(len(controller_summary(root)), 2)


if __name__ == "__main__":
    unittest.main()
