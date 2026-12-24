"""Reproduce QA way identifiers from the exact public PBF. Dev-only pyosmium.
No geometry or private contributor records are emitted. Not production access data.
"""
import hashlib, json, sys
from pathlib import Path
import osmium

PIN = "a29fe14b5cd615a3b862c851e022f836a2453cd530f82c09a36fd92baeb14af6"
if len(sys.argv) != 2:
    raise SystemExit("Provide the exact pinned public Kenya PBF.")
pbf = Path(sys.argv[1])
with pbf.open("rb") as f:
    if hashlib.file_digest(f, "sha256").hexdigest() != PIN:
        raise SystemExit("Source mismatch; do not reuse the policy.")
with osmium.io.Reader(str(pbf)) as reader:
    if reader.header().get("osmosis_replication_timestamp") != "2026-12-22T21:21:12Z":
        raise SystemExit("Source date mismatch.")

class Inspect(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.route_members = None
        self.ways = {}
    def relation(self, r):
        if r.id == 20683948:
            assert r.tags.get("name") == "Nairobi Expressway" and r.tags.get("route") == "road"
            self.route_members = {m.ref for m in r.members if m.type == "w"}
    def way(self,w):
        name=w.tags.get("name","")
        highway=w.tags.get("highway","")
        if highway in ("motorway","motorway_link") or "expressway" in name.lower() or w.tags.get("ref") == "A8/E":
            self.ways[w.id] = (name,highway,w.tags.get("ref"),{n.ref for n in w.nodes})
h=Inspect()
h.apply_file(str(pbf),locations=False)
main=h.route_members
if main is None or len(main)!=66 or not main<=h.ways.keys():
    raise SystemExit("Unexpected mainline relation membership.")
links={i:w for i,w in h.ways.items() if w[1]=="motorway_link"}
named={i for i,w in links.items() if "expressway" in w[0].lower()}
nodes=set().union(*(h.ways[i][3] for i in main))
connected=set()
while True:
    new={i for i,w in links.items() if i not in connected and w[3]&nodes}
    if not new:break
    connected |= new
    nodes.update(set().union(*(links[i][3] for i in new)))
outside={i for i,w in h.ways.items() if i not in main and w[0]=="Nairobi Expressway" and w[1]=="motorway"}
surface={i for i,w in h.ways.items() if w[0]=="Nairobi Expressway" and w[1]=="trunk" and w[2]=="A8"}
assert named<=connected and len(named)==18 and len(connected)==68 and len(outside)==1 and len(surface)==17
print(json.dumps({"mainline":sorted(main),"namedRamps":sorted(named),"connectedRampReview":sorted(connected-named),"mainlineReview":sorted(outside),"surfaceReferences":sorted(surface)},indent=2))
