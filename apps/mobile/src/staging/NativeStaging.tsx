import React, { useEffect, useState, useRef } from 'react';
import { AppState, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { formatMetric, formatNairobi, fuelMetrics } from '@goway/domain';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeCompletionForm } from './NativeCompletionForm';
import { createNativeProvider, createNativeSession, initialNativeState, type Config, type NativeState } from './identity';

export function NativeStaging({config,completionEnabled=false}:{config:Config;completionEnabled?:boolean}) {
  const [state,setState]=useState<NativeState>(initialNativeState);
  const [guideOpen,setGuideOpen]=useState(false);
  const [editing,setEditing]=useState<string|null>(null);
  const [email,setEmail]=useState(''),[password,setPassword]=useState('');
  const controller=useRef<ReturnType<typeof createNativeSession>|null>(null);
  useEffect(()=>{
    const client=createNativeSession(createNativeProvider(config),next=>{setState(next);if(next.status!=='ready')setEditing(null);},Date.now,completionEnabled);
    controller.current=client;
    let wasActive=false;
    const lifecycle=(next:string|null|undefined)=>{
      const isActive=next==='active';
      if(isActive&&!wasActive) void client.resume();
      else if(!isActive) { setEmail(''); setPassword(''); client.suspend(); }
      wasActive=isActive;
    };
    const sub=AppState.addEventListener('change',lifecycle);
    lifecycle(AppState.currentState);
    return ()=>{sub.remove();controller.current=null;client.dispose();};
  },[config,completionEnabled]);
  useEffect(()=>{
    if(state.status!=='ready'||state.recheckBy===undefined) return;
    const timer=setTimeout(()=>controller.current?.stale(),Math.max(0,state.recheckBy-Date.now()));
    return ()=>clearTimeout(timer);
  },[state]);
  const submit=()=>{const copy=password;setPassword('');void controller.current?.signIn(email,copy);};
  const signOut=()=>{setPassword('');setEmail('');void controller.current?.signOut();};
  return <SafeAreaView style={styles.safe}><StatusBar barStyle="light-content"/>
    <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
      <Text accessibilityRole="header" style={styles.brand}>◇ GoWay</Text>
      <Text style={styles.tag}>SYNTHETIC NATIVE STAGING</Text>
      <Text accessibilityRole="header" style={styles.heading}>Invitation-only workspace access</Text>
      <Text style={styles.body}>Fictional accounts only. Session stays in memory; sign in again after closing the app. No tracking, payments or account creation. {completionEnabled?'Synthetic trip completion enabled.':'Trip records are read-only.'}</Text>
      <Pressable accessibilityRole="button" accessibilityState={{expanded:guideOpen}} style={styles.secondary} onPress={()=>setGuideOpen(v=>!v)}><Text style={styles.ink}>{guideOpen?'Close workspace guide':'Getting started with staging'}</Text></Pressable>
      {guideOpen && <View style={styles.card}><Text accessibilityRole="header" style={styles.heading}>Workspace walkthrough</Text>
        <Text style={styles.body}>1. Sign in with the assigned fictional email and password. No public signup. The session is not saved on the device.</Text>
        <Text style={styles.body}>2. Select an authorized workspace and inspect the records. A driver sees only assigned trips. Dates use Nairobi time; unavailable means unknown, not measured zero.</Text>
        {completionEnabled && <Text style={styles.body}>3. Open the completion form for an authorized open trip. Enter EAT start and end, measured metrics and attributed cost. Leave unknown blank. If unconfirmed, retry exactly the same completion or inspect the record after refreshing. Never enter a second conflicting completion.</Text>}
        <Text style={styles.body}>Refresh to recheck access, sign out when done. Backgrounding clears visible records; returning checks permission again. No actual tracking, payments or live fleet.</Text>
      </View>}
      {state.status==='signed-out'  && <View style={styles.card}>
        <Text style={styles.body}>Synthetic email</Text>
        <TextInput accessibilityLabel="Synthetic email" style={styles.input} value={email} onChangeText={setEmail}
          autoCapitalize="none" autoCorrect={false} autoComplete="off" textContentType="none" keyboardType="email-address" maxLength={254}/>
        <Text style={styles.body}>Synthetic password</Text>
        <TextInput accessibilityLabel="Synthetic password" style={styles.input} value={password} onChangeText={setPassword}
          autoCapitalize="none" autoCorrect={false} autoComplete="off" textContentType="none" secureTextEntry maxLength={1024}/>
        <Pressable accessibilityRole="button" style={styles.primary} onPress={submit}><Text style={styles.primaryText}>Sign in</Text></Pressable>
      </View>}
      <Text accessibilityLiveRegion="polite" style={styles.body}>{state.message}</Text>
      {state.status==='ready' && <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.heading}>Available workspaces</Text>
        {state.workspaces.map(row=><Pressable key={row.id} accessibilityRole="button" accessibilityState={{selected:state.selected?.id===row.id}}
          style={styles.secondary} onPress={()=>void controller.current?.refresh(row.id)}>
          <Text style={styles.ink}>{row.name}</Text><Text style={styles.body}>Current role: {row.role}</Text>
        </Pressable>)}
        {state.selected && state.trips && <View style={styles.result}>
          <Text style={styles.ink}>{state.selected.name} · {state.selected.role}</Text>
          <Text accessibilityRole="header" style={styles.heading}>Fictional trip and fuel records</Text>
          <Text style={styles.body}>{state.selected.role==='driver'?'Your assigned trips only.':'Organization-scoped trips only.'} {completionEnabled?'Open trips allow fictional completion.':'Read-only.'} Ordered by planned start. {state.trips.limited?'Showing 50 records; more exist.':'Up to 50 records displayed.'} Not a complete fleet report or live movement.</Text>
          {!state.trips.rows.length && <Text style={styles.body}>No matching authorized trips.</Text>}
          {state.trips.rows.map(trip=>{
            const cost=trip.costCents===null?null:trip.costCents/100;
            const rates=fuelMetrics(trip.distanceKm,trip.liters,cost);
            return <View key={trip.id} style={styles.trip}>
              <Text style={styles.ink}>{trip.vehicleName} · Trip {trip.id.slice(0,8)}</Text>
              <Text style={styles.body}>Planned: {formatNairobi(trip.plannedStart)} to {formatNairobi(trip.plannedEnd)}</Text>
              <Text style={styles.body}>Actual: {trip.actualStart===null?'Unavailable':formatNairobi(trip.actualStart)} to {trip.actualEnd===null?'Unavailable':formatNairobi(trip.actualEnd)}</Text>
              <Text style={styles.body}>Actual duration: {formatMetric(trip.actualMinutes,'min',0)}</Text>
              <Text style={styles.body}>Distance: {formatMetric(trip.distanceKm,'km',2)}</Text>
              <Text style={styles.body}>Consumed fuel: {formatMetric(trip.liters,'L',3)} · Trip-attributed cost: {formatMetric(cost,'KSh',2)}</Text>
              <Text style={styles.body}>Fuel efficiency: {formatMetric(rates.litersPer100Km,'L/100 km')} · Cost per km: {formatMetric(rates.kesPerKm,'KSh/km',2)}</Text>
              {completionEnabled&&trip.actualEnd===null&&(editing===trip.id?<NativeCompletionForm key={trip.id} trip={trip}
                submit={fields=>void controller.current?.complete(trip.id,fields)} cancel={()=>setEditing(null)}/>:
                <Pressable accessibilityRole="button" style={styles.secondary} onPress={()=>setEditing(trip.id)}><Text style={styles.ink}>Open completion form</Text></Pressable>)}
            </View>;
          })}
          <Text style={styles.body}>Missing amounts are unavailable, not zero. Consumed fuel is not a fuel purchase receipt.</Text>
        </View>}
      </View>}
      {state.canSignOut && <>
        {state.retryCompletion&&<Pressable accessibilityRole="button" style={styles.primary} onPress={()=>void controller.current?.retryCompletion()}><Text style={styles.primaryText}>Retry same completion</Text></Pressable>}
        {['ready','no-workspaces','unavailable'].includes(state.status) && <Pressable accessibilityRole="button" style={styles.secondary} onPress={()=>void controller.current?.refresh()}>
          <Text style={styles.ink}>Refresh workspace access</Text></Pressable>}
        <Pressable accessibilityRole="button" style={styles.secondary} onPress={signOut}><Text style={styles.ink}>Sign out</Text></Pressable>
      </>}
      <Text style={styles.body}>Local sign-out clears this session; the server controls token expiry and revocation. No production account or real fleet records are enabled.</Text>
    </ScrollView></SafeAreaView>;
}

const styles=StyleSheet.create({
  safe:{flex:1,backgroundColor:'#091518'},screen:{padding:16,paddingBottom:36,gap:14},
  brand:{fontSize:23,fontWeight:'800',color:'#F1F6F4'},tag:{color:'#9EF0D2',fontSize:12,fontWeight:'700',letterSpacing:1},
  heading:{fontSize:24,fontWeight:'800',color:'#F1F6F4'},body:{fontSize:15,lineHeight:22,color:'#BCD4D1'},ink:{fontSize:16,fontWeight:'600',color:'#F1F6F4'},
  card:{gap:10,backgroundColor:'#112226',borderColor:'#305154',borderWidth:1,borderRadius:14,padding:14},
  input:{minHeight:48,borderWidth:1,borderColor:'#4e6e70',borderRadius:8,padding:10,color:'#F1F6F4',fontSize:16,backgroundColor:'#0b191c'},
  primary:{minHeight:48,backgroundColor:'#9EF0D2',borderRadius:8,justifyContent:'center',alignItems:'center',padding:10},
  primaryText:{color:'#09231C',fontWeight:'700',fontSize:16},secondary:{minHeight:48,padding:12,borderWidth:1,borderColor:'#305154',borderRadius:8,gap:4},
  result:{borderTopWidth:1,borderTopColor:'#305154',paddingTop:10,gap:8},trip:{borderWidth:1,borderColor:'#305154',borderRadius:8,padding:10,gap:4},
});
