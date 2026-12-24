import React, {useState} from 'react';
import {Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {initialCompletionFields,type CompletionFields} from './completion';
import type {NativeTrip} from './trips';

export function NativeCompletionForm({trip,submit,cancel}:{trip:NativeTrip;submit:(fields:CompletionFields)=>void;cancel:()=>void}){
  const [values,setValues]=useState<CompletionFields>(()=>initialCompletionFields(trip));
  if(trip.actualEnd!==null)return null;
  if(trip.actualStart!==null&&!trip.actualStartMinuteAligned)return <Text style={styles.body}>Existing start has finer precision than this preview supports. Ask the staging administrator to review the trip.</Text>;
  const fields:readonly {key:keyof CompletionFields;label:string;locked:boolean;time?:boolean}[]=[
    {key:'actualStart',label:'Actual start (EAT, YYYY-MM-DD HH:MM)',locked:trip.actualStart!==null,time:true},
    {key:'actualEnd',label:'Actual end (EAT, YYYY-MM-DD HH:MM)',locked:false,time:true},
    {key:'distance',label:'Distance (km, up to 2 decimals)',locked:trip.distanceKm!==null},
    {key:'fuel',label:'Fuel consumed (L, up to 3 decimals)',locked:trip.liters!==null},
    {key:'cost',label:'Trip-attributed fuel cost (KSh, up to 2 decimals)',locked:trip.costCents!==null},
  ];
  return <View style={styles.panel}>
    <Text accessibilityRole="header" style={styles.heading}>Record fictional completion</Text>
    {fields.map(field=><View key={field.key} style={styles.field}>
      <Text style={styles.body}>{field.label}{field.locked?' · Locked':''}</Text>
      <TextInput accessibilityLabel={field.label} editable={!field.locked} style={[styles.input,field.locked&&styles.locked]} value={values[field.key]}
        onChangeText={value=>{if(!field.locked)setValues(old=>({...old,[field.key]:value}));}} maxLength={field.time?16:12}
        autoCorrect={false} autoCapitalize="none" keyboardType={field.time?'default':'decimal-pad'} placeholder={field.time?'2026-12-20 09:15':'Leave blank if unknown'}
        placeholderTextColor="#a0b9d3"/>
    </View>)}
    <Text style={styles.body}>Previously recorded values are locked. Leave unknown amounts blank; zero means measured zero. Confirm once: a completed trip cannot be overwritten.</Text>
    <Pressable accessibilityRole="button" style={styles.primary} onPress={()=>submit(values)}><Text style={styles.primaryText}>Record completion</Text></Pressable>
    <Pressable accessibilityRole="button" style={styles.secondary} onPress={cancel}><Text style={styles.body}>Cancel</Text></Pressable>
  </View>;
}

const styles=StyleSheet.create({
  panel:{borderTopWidth:1,borderTopColor:'#345478',paddingTop:10,gap:10},field:{gap:4},
  heading:{fontSize:18,fontWeight:'700',color:'#f1f6ff'},body:{fontSize:15,lineHeight:22,color:'#bed3ed'},
  input:{minHeight:48,padding:10,borderWidth:1,borderColor:'#55799e',borderRadius:8,color:'#f1f6ff',fontSize:16,backgroundColor:'#0b1b30'},
  locked:{opacity:.75},primary:{minHeight:48,justifyContent:'center',alignItems:'center',backgroundColor:'#83bdff',borderRadius:8,padding:10},
  primaryText:{fontSize:16,fontWeight:'700',color:'#071c36'},secondary:{minHeight:48,padding:10,borderWidth:1,borderColor:'#345478',borderRadius:8},
});
