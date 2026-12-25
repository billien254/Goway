"""Reproduce fixed public passenger/toll/parking reference identities in the pinned PBF.
No private waypoints, security infrastructure search or path geometry. The mean
of the mapped polygon vertices is only a QA reference, never a road entrance.
"""
import hashlib
import json
from pathlib import Path
import sys
import osmium

HASH="a29fe14b5cd615a3b862c851e022f836a2453cd530f82c09a36fd92baeb14af6"
TIMESTAMP="2026-12-22T21:21:12Z"
EXPECTED={
    ("node",1537502919):("Kencom","amenity","bus_station"),
    ("node",9767562073):("JKIA Entrance","barrier","toll_booth"),
    ("way",1541438715):("Terminal 1A","aeroway","terminal"),
    ("way",423403470):("Terminal 2","aeroway","terminal"),
    ("way",301737580):("P3","amenity","parking"),
}

def inspect(path):
    with path.open("rb") as f:
        if hashlib.file_digest(f,"sha256").hexdigest()!=HASH:
            raise ValueError("Pinned public PBF differs. A new source needs independent review.")
    with osmium.io.Reader(str(path)) as r:
        h=r.header()
        if h.get("osmosis_replication_timestamp")!=TIMESTAMP or h.get("osmosis_replication_sequence_number")!="4445":
            raise ValueError("Unexpected source date or replication sequence.")
    observed={}
    # Native id filter avoids materializing unrelated objects into Python.
    objects=osmium.FileProcessor(str(path),osmium.osm.NODE|osmium.osm.WAY).with_locations("flex_mem").with_filter(osmium.filter.IdFilter({k[1] for k in EXPECTED}))
    for o in objects:
        kind="node" if o.is_node() else "way"
        key=(kind,o.id)
        if key not in EXPECTED:continue
        name,tag,value=EXPECTED[key]
        t=dict(o.tags)
        if t.get("name")!=name or t.get(tag)!=value or key in observed:
            raise ValueError("A reviewed object identity/tag does not match.")
        if kind=="node":
            if not o.location.valid():raise ValueError("Missing public point.")
            points=[(o.location.lat,o.location.lon)]
        else:
            if len(o.nodes)<4 or o.nodes[0].ref!=o.nodes[-1].ref or not all(n.location.valid() for n in o.nodes):
                raise ValueError("Reviewed polygon incomplete.")
            points=[(n.location.lat,n.location.lon) for n in o.nodes]
        # Deliberately not the building/parking entrance or geometric centroid.
        lat=round(sum(p[0] for p in points)/len(points),7)
        lon=round(sum(p[1] for p in points)/len(points),7)
        if not (-1.55<lat<-1.10 and 36.55<lon<37.15):raise ValueError("Reference outside local QA envelope.")
        item={"osmType":kind,"osmId":o.id,"name":name,"tag":tag+"="+value,"point":{"lat":lat,"lon":lon},"referenceMethod":"mapped-node" if kind=="node" else "mean-of-polygon-vertices"}
        if key==("way",301737580):
            if t.get("parking")!="surface" or t.get("fee")!="yes" or "access" in t:
                raise ValueError("Mapped parking tags changed; review before interpretation.")
            item.update({"parking":"surface","fee":"yes","access":"not-tagged"})
        observed[key]=item
    if observed.keys()!=EXPECTED.keys():raise ValueError("Required public reference missing.")
    return {"datasetSha256":HASH,"timestamp":TIMESTAMP,"origin":observed[("node",1537502919)],"references":[observed[k] for k in EXPECTED if k!=("node",1537502919)]}

if __name__=="__main__":
    if len(sys.argv)!=2:raise SystemExit("Supply the absolute pinned public PBF path.")
    path=Path(sys.argv[1])
    if not path.is_absolute():raise SystemExit("Absolute PBF path required.")
    print(json.dumps(inspect(path)))
