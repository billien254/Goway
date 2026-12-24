import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { elapsedMinutes, findRoute, fleet, fleetStatus, fleetFuelSummary, formatFuelCoverage, formatMetric, formatNairobi, fuelMetrics, modes, places, roadReport, type Place, type TravelMode } from '@goway/domain';

import { nativeStagingConfig } from './staging/identity';
import { NativeStaging } from './staging/NativeStaging';

// Separate opt-in app build; default fixture remains offline and unauthenticated.
const nativeStaging = nativeStagingConfig({
  enabled:process.env.EXPO_PUBLIC_GOWAY_NATIVE_STAGING,
  url:process.env.EXPO_PUBLIC_GOWAY_SUPABASE_URL,
  key:process.env.EXPO_PUBLIC_GOWAY_SUPABASE_PUBLISHABLE_KEY,
});
const summary = fleetFuelSummary(fleet);
const experiences = ['Personal', 'Business', 'Commercial'] as const;
const theme = { bg: '#081325', panel: '#13243b', border: '#345478', ink: '#f1f6ff', sub: '#bed3ed', accent: '#83bdff', dark: '#071c36' };
function Pill<T extends string>({value, selected, onPress}: {value:T; selected:boolean; onPress:(value:T)=>void}) {
  return <Pressable accessibilityRole="button" accessibilityState={{selected}} onPress={()=>onPress(value)}
    style={[styles.pill,selected && styles.selected]}><Text style={[styles.pillText, selected && styles.selectedText]}>{value}</Text></Pressable>;
}
function Choices<T extends string>({label, values, value, onChange}: {label:string; values:readonly T[]; value:T; onChange:(v:T)=>void}) {
  return <View style={styles.group}><Text style={styles.body}>{label}</Text><View style={styles.row}>
    {values.map(item=><Pill key={item} value={item} selected={item===value} onPress={onChange}/>)}</View></View>;
}
function Content() {
  const [guideOpen,setGuideOpen] = useState(false);
  const [experience,setExperience] = useState<typeof experiences[number]>('Personal');
  const [reduceMotion,setReduceMotion]=useState(true);
  const motion=useRef(new Animated.Value(1)).current;
  useEffect(()=>{
    let active=true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(active)setReduceMotion(value)},()=>{});
    const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduceMotion);
    return ()=>{active=false;sub.remove()};
  },[]);
  useEffect(()=>{
    motion.stopAnimation();
    if(reduceMotion){motion.setValue(1);return}
    motion.setValue(0);
    const animation=Animated.timing(motion,{toValue:1,duration:180,useNativeDriver:true});
    animation.start();
    return ()=>animation.stop();
  },[experience,reduceMotion,motion]);
  const [origin,setOrigin] = useState<Place>('Westlands');
  const [destination,setDestination] = useState<Place>('Upper Hill');
  const [mode,setMode] = useState<TravelMode>('Driving');
  const [result,setResult] = useState<ReturnType<typeof findRoute> | null>(null);
  const [selected,setSelected] = useState(fleet[0]?.id ?? '');
  const vehicle = fleet.find(v=>v.id===selected);
  const fuel = vehicle && fuelMetrics(vehicle.distanceKm,vehicle.liters,vehicle.costKes);
  return <SafeAreaView style={styles.safe}><StatusBar barStyle="light-content"/>
    <ScrollView contentContainerStyle={styles.screen}>
      <View style={styles.top}><Text style={styles.brand}>◇ GoWay</Text><Text style={styles.tag}>SIMULATED PILOT</Text></View>
      <View style={styles.hero}><Text style={styles.tag}>KENYA PILOT / NAIROBI</Text>
        <Text accessibilityRole="header" style={styles.title}>Find your way.{"\n"}Move smarter.</Text>
        <Text style={styles.body}>Plan journeys, review trips and manage fleet fuel in one place.</Text>
        <Text style={styles.warning}>Nairobi sample data only. No live GPS, road conditions or navigation.</Text>
        <Pressable accessibilityRole="button" accessibilityState={{expanded:guideOpen}} onPress={()=>setGuideOpen(v=>!v)} style={styles.guideButton}><Text style={styles.guideLink}>{guideOpen?'Close guide':'Getting started'}</Text></Pressable>
      </View>
      {guideOpen && <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.heading}>Getting started with GoWay</Text>
        <Text style={styles.body}>Explore fictional sample journeys. Nothing here starts live navigation, GPS tracking or actual fleet updates.</Text>
        {([
          ['Personal','Choose starting point, destination and travel mode, then Show sample route. Read warnings as unverified and choose another supported sample if unavailable.'],
          ['Business','Compare planned and actual times, Nairobi dates and distance. The default view is read-only sample data.'],
          ['Commercial','Select a vehicle to see last-seen status, trip timing and fuel. Offline means stale, not necessarily stopped. Unavailable means not measured.']
        ] as const).map(([name,description],i)=><View key={name} style={styles.guideStep}><Text style={styles.tag}>0{i+1} / {name.toUpperCase()}</Text><Text style={styles.body}>{description}</Text><Pressable accessibilityRole="button" onPress={()=>{setExperience(name);setGuideOpen(false)}} style={styles.guideButton}><Text style={styles.guideLink}>Explore {name}</Text></Pressable></View>)}
        <Text style={styles.body}>Default native sample works offline and does not sign you in, collect location or transfer money. Any separate staging build must be authorized.</Text>
      </View>}
      <Choices label="GoWay experience" values={experiences} value={experience} onChange={setExperience}/>
      <Animated.View style={[styles.flow,{opacity:motion.interpolate({inputRange:[0,1],outputRange:[.9,1]}),transform:[{translateY:motion.interpolate({inputRange:[0,1],outputRange:[5,0]})}]}]}>
      {experience==='Personal' && <>
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.heading}>Plan a sample route</Text>
          <Choices label="Starting point" values={places} value={origin} onChange={value=>{setOrigin(value);setResult(null)}}/>
          <Choices label="Destination" values={places} value={destination} onChange={value=>{setDestination(value);setResult(null)}}/>
          <Choices label="Travel mode" values={modes} value={mode} onChange={value=>{setMode(value);setResult(null)}}/>
          <Pressable accessibilityRole="button" style={styles.primary} onPress={()=>setResult(findRoute(origin,destination,mode))}><Text style={styles.selectedText}>Show sample route</Text></Pressable>
          <Text accessibilityLiveRegion="polite" style={styles.body}>{result?.ok ? `${result.route.distanceKm} km · ${result.route.minutes} min\nSample via ${result.route.via}` : result?.reason ?? 'No route selected yet.'}</Text>
        </View>
        <View style={styles.card}><Text style={styles.tag}>{roadReport.state}</Text><Text accessibilityRole="header" style={styles.heading}>{roadReport.heading}</Text><Text style={styles.body}>{roadReport.detail}</Text></View>
      </>}
      {experience==='Business' && <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.heading}>Business trip ledger</Text><Text style={styles.body}>Read-only sample workspace.</Text>
        {fleet.map(v=><View key={v.id} style={styles.detail}><Text style={styles.titleSmall}>{v.id} · {v.label}</Text>
          <Text style={styles.body}>Planned: {formatNairobi(v.plannedStart)} to {formatNairobi(v.plannedEnd)}</Text>
          {v.actualStart !== null && v.actualEnd !== null &&
            <Text style={styles.body}>Actual window: {formatNairobi(v.actualStart)} to {formatNairobi(v.actualEnd)}</Text>}
          <Text style={styles.body}>Actual: {formatMetric(elapsedMinutes(v.actualStart,v.actualEnd),'min',0)} · Distance: {formatMetric(v.distanceKm,'km')}</Text></View>)}
      </View>}
      {experience==='Commercial' && <>
        <View style={styles.card}><Text accessibilityRole="header" style={styles.heading}>Vehicle movement</Text>
          {fleet.map(v=><Pressable key={v.id} accessibilityRole="button" accessibilityState={{selected:v.id===selected}} onPress={()=>setSelected(v.id)} style={[styles.vehicle,v.id===selected && styles.vehicleSelected]}>
            <Text style={styles.titleSmall}>{v.id} · {v.label} · {fleetStatus(v)}</Text><Text style={styles.body}>Last seen {formatNairobi(v.lastSeen)} · {v.area}</Text>
          </Pressable>)}
        </View>
        {vehicle && fuel && <View style={styles.card}><Text accessibilityRole="header" style={styles.heading}>{vehicle.id} · Trip detail</Text>
          <Text style={styles.body}>Consumed: {formatMetric(vehicle.liters,'L')} · Trip-attributed cost: {formatMetric(vehicle.costKes,'KSh',0)}</Text>
          <Text style={styles.body}>Efficiency: {formatMetric(fuel.litersPer100Km,'L/100 km')}</Text>
          <Text style={styles.body}>Cost per kilometer: {formatMetric(fuel.kesPerKm,'KSh/km',2)}</Text>
          <Text style={styles.body}>Planned: {formatMetric(elapsedMinutes(vehicle.plannedStart,vehicle.plannedEnd),'min',0)}</Text>
          <Text style={styles.body}>Actual: {formatMetric(elapsedMinutes(vehicle.actualStart,vehicle.actualEnd),'min',0)}</Text>
        </View>}
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.heading}>Sample fuel and cost coverage</Text>
          <Text style={styles.body}>Fictional snapshot of {summary.rowCount} rows, including an open trip. Not a completed-trip or fleet-wide report.</Text>
          <Text style={styles.body}>Known distance: {formatMetric(summary.knownDistanceKm,'km',2)} ({summary.knownDistanceRows}/{summary.rowCount} rows).</Text>
          <View style={styles.detail}>
            <Text accessibilityRole="header" style={styles.titleSmall}>Measured consumption</Text>
            <Text style={styles.body}>Fuel coverage: {formatFuelCoverage(summary.fuel,summary)}</Text>
            <Text style={styles.body}>Matched consumption: {formatMetric(summary.fuel.amount,'L')}</Text>
            <Text style={styles.body}>Matched fuel efficiency: {formatMetric(summary.fuel.rate,'L/100 km')}</Text>
          </View>
          <View style={styles.detail}>
            <Text accessibilityRole="header" style={styles.titleSmall}>Trip-attributed cost</Text>
            <Text style={styles.body}>Cost coverage: {formatFuelCoverage(summary.cost,summary)}</Text>
            <Text style={styles.body}>Matched cost: {formatMetric(summary.cost.amount,'KSh',2)}</Text>
            <Text style={styles.body}>Matched fuel cost per km: {formatMetric(summary.cost.rate,'KSh/km',2)}</Text>
          </View>
          <Text style={styles.body}>Only matching measurements and usable distance count toward each rate. Unknown and zero-distance records do not dilute rates. Fuel purchased is not necessarily fuel consumed.</Text>
        </View>
      </>}
      </Animated.View>
    </ScrollView></SafeAreaView>;
}

export default function App() { return <SafeAreaProvider>{nativeStaging?<NativeStaging config={nativeStaging} completionEnabled={process.env.EXPO_PUBLIC_GOWAY_NATIVE_TRIP_COMPLETION==='1'}/>:<Content/>}</SafeAreaProvider>; }

const styles = StyleSheet.create({
  safe:{flex:1,backgroundColor:theme.bg},screen:{padding:16,paddingBottom:36,gap:14},
  top:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:8},
  brand:{fontSize:23,fontWeight:'800',color:theme.ink},tag:{color:theme.accent,fontSize:12,fontWeight:'700',letterSpacing:1},
  flow:{gap:14},
  hero:{gap:11,padding:17,borderRadius:22,borderWidth:1,borderColor:'#4e87c1',backgroundColor:'#17395c'},
  title:{fontSize:38,lineHeight:42,fontWeight:'800',color:theme.ink,letterSpacing:-1.8},
  guideButton:{minHeight:44,justifyContent:'center',alignItems:'center',borderRadius:12,borderWidth:1,borderColor:'#5f9ddd',padding:10},guideLink:{fontSize:15,fontWeight:'700',color:theme.accent},guideStep:{gap:8,borderTopWidth:1,borderTopColor:theme.border,paddingTop:10},
  warning:{borderLeftWidth:3,borderLeftColor:theme.accent,padding:10,backgroundColor:theme.panel,color:theme.ink,fontSize:15},
  body:{color:theme.sub,fontSize:15,lineHeight:22},row:{flexDirection:'row',flexWrap:'wrap',gap:7},group:{gap:5},
  pill:{borderColor:theme.border,borderWidth:1,borderRadius:12,paddingHorizontal:12,minHeight:44,justifyContent:'center'},
  pillText:{color:theme.ink,fontSize:15},selected:{backgroundColor:theme.accent,borderColor:theme.accent},
  selectedText:{color:theme.dark,fontSize:15,fontWeight:'700'},primary:{backgroundColor:theme.accent,minHeight:44,padding:10,borderRadius:8,justifyContent:'center',alignItems:'center'},
  card:{gap:11,backgroundColor:theme.panel,borderColor:theme.border,borderWidth:1,padding:14,borderRadius:20},
  heading:{fontWeight:'800',color:theme.ink,fontSize:23},titleSmall:{fontSize:16,color:theme.ink,fontWeight:'700'},
  detail:{borderTopWidth:1,borderTopColor:theme.border,paddingVertical:7},
  vehicle:{borderWidth:1,borderColor:theme.border,borderRadius:8,padding:9,minHeight:44},vehicleSelected:{borderWidth:2,borderColor:theme.accent,padding:8},
});
