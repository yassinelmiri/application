import React, { useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { ActivityIndicator, Alert, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import AnntelSms from "./modules/anntel-sms";
import { pairDevice, claimNextMessage, reportMessageStatus, type DeviceCredentials } from "./src/api";

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "https://marketing.anntel.fr").replace(/\/+$/, "");
const CREDENTIALS_KEY = "anntel_sms_device_credentials";

function isValidPhone(value: string): boolean {
  return /^\+[1-9][0-9]{7,14}$/.test(value);
}

export default function App() {
  const [pairCode, setPairCode] = useState("");
  const [deviceName, setDeviceName] = useState("Anntel Android");
  const [credentials, setCredentials] = useState<DeviceCredentials | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("Not connected");
  const [sent, setSent] = useState(0);

  useEffect(() => {
    let active = true;
    SecureStore.getItemAsync(CREDENTIALS_KEY).then(value => {
      if (!active || !value) return;
      try {
        const saved = JSON.parse(value) as DeviceCredentials;
        if (saved.deviceId && saved.accessToken && saved.expiresAt && new Date(saved.expiresAt).getTime() > Date.now()) {
          setCredentials(saved);
          setStatus("Connected · secure device credentials restored");
        } else {
          void SecureStore.deleteItemAsync(CREDENTIALS_KEY);
          setStatus("Saved session expired · pair this device again");
        }
      } catch {
        void SecureStore.deleteItemAsync(CREDENTIALS_KEY);
        setStatus("Saved session invalid · pair this device again");
      }
    }).catch(() => setStatus("Secure credential storage unavailable"));
    return () => { active = false; };
  }, []);

  async function connect() {
    if (!API_URL) return Alert.alert("Backend not configured", "Set EXPO_PUBLIC_API_URL first.");
    if (!/^https:\/\//i.test(API_URL) && !/^http:\/\/localhost(:\d+)?$/i.test(API_URL)) {
      return Alert.alert("Insecure API URL", "Use an HTTPS API URL for device pairing.");
    }
    if (!pairCode.trim()) return Alert.alert("Pairing code required", "Enter a one-time code from the dashboard.");
    setBusy(true);
    try {
      const nextCredentials = await pairDevice(API_URL, pairCode.trim(), deviceName.trim() || "Anntel Android");
      await SecureStore.setItemAsync(CREDENTIALS_KEY, JSON.stringify(nextCredentials));
      setCredentials(nextCredentials);
      setStatus("Connected · waiting for approved messages");
      setPairCode("");
    } catch (e) {
      Alert.alert("Connection failed", e instanceof Error ? e.message : "Unknown error");
    } finally { setBusy(false); }
  }

  async function disconnect() {
    setBusy(true);
    try {
      await SecureStore.deleteItemAsync(CREDENTIALS_KEY);
      setCredentials(null);
      setStatus("Disconnected · revoke this device in the dashboard to invalidate its token");
    } catch {
      Alert.alert("Could not clear credentials", "Please try again. The device token may still be stored securely.");
    } finally { setBusy(false); }
  }

  useEffect(() => {
    if (!credentials) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      try {
        if (new Date(credentials.expiresAt).getTime() <= Date.now()) {
          await SecureStore.deleteItemAsync(CREDENTIALS_KEY);
          if (!stopped) {
            setCredentials(null);
            setStatus("Device session expired · pair again");
          }
          return;
        }
        const job = await claimNextMessage(API_URL, credentials);
        if (job && !stopped) {
          if (!job.id) {
            setStatus("Queue error · job has no message ID");
          } else if (job.optIn !== true || !isValidPhone(job.phoneE164) || !job.body?.trim() ||
            !job.leaseExpiresAt || new Date(job.leaseExpiresAt).getTime() <= Date.now()) {
            await reportMessageStatus(API_URL, credentials, job.id, "rejected", "Invalid job, expired lease, or missing explicit opt-in");
            setStatus("Connected · invalid, expired, or non-consented job rejected");
          } else {
            let submittedResult: string | null = null;
            try {
              const permission = await AnntelSms.requestPermissionAsync();
              if (!permission.granted) throw new Error("SMS permission was not granted in Android settings.");
              submittedResult = await AnntelSms.sendSmsAsync(job.phoneE164, job.body);
            } catch (e) {
              const detail = e instanceof Error ? e.message : "SMS failed";
              try { await reportMessageStatus(API_URL, credentials, job.id, "failed", detail); }
              catch { /* Lease expiry is handled server-side without blind resend. */ }
              setStatus("Connected · last message failed");
            }
            if (submittedResult) {
              setSent(v => v + 1);
              setStatus("Connected · SMS accepted by Android (delivery not confirmed)");
              try {
                await reportMessageStatus(API_URL, credentials, job.id, "submitted", submittedResult);
              } catch {
                setStatus("SMS accepted by Android · result sync pending; do not resend manually");
              }
            }
          }
        }
      } catch (e) {
        if (e instanceof Error && e.message.startsWith("API 401:")) {
          await SecureStore.deleteItemAsync(CREDENTIALS_KEY);
          if (!stopped) {
            setCredentials(null);
            setStatus("Device token revoked or expired · pair again");
          }
          return;
        }
        if (!stopped) setStatus(e instanceof Error ? e.message : "Backend connection error");
      }
      if (!stopped) timer = setTimeout(poll, 5000);
    };
    void poll();
    return () => { stopped = true; if (timer) clearTimeout(timer); };
  }, [credentials]);

  return <SafeAreaView style={styles.safe}><StatusBar style="dark" /><ScrollView contentContainerStyle={styles.page}>
    <Text style={styles.eyebrow}>ANNTEL MARKETING</Text><Text style={styles.title}>SMS Gateway</Text>
    <Text style={styles.subtitle}>Connect this Android phone to your campaign dashboard.</Text>
    <View style={styles.card}>
      <View style={styles.row}><View style={[styles.dot, credentials ? styles.green : styles.grey]} /><Text style={styles.status}>{status}</Text></View>
      <Text style={styles.label}>MESSAGES SUBMITTED THIS SESSION</Text><Text style={styles.metric}>{sent}</Text>
    </View>
    {!credentials ? <View style={styles.card}>
      <Text style={styles.heading}>Pair your device</Text><Text style={styles.copy}>Generate a one-time pairing code in your dashboard, then enter it here.</Text>
      <TextInput value={deviceName} onChangeText={setDeviceName} placeholder="Device name" autoCapitalize="words" style={styles.input} />
      <TextInput value={pairCode} onChangeText={setPairCode} placeholder="One-time pairing code" autoCapitalize="characters" autoCorrect={false} style={styles.input} />
      <TouchableOpacity style={styles.button} onPress={connect} disabled={busy}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Connect device</Text>}</TouchableOpacity>
    </View> : <View style={styles.card}><Text style={styles.heading}>Device paired</Text><Text style={styles.copy}>This phone is checking the server queue. Polling currently runs while the app is open.</Text><TouchableOpacity style={styles.secondary} onPress={disconnect} disabled={busy}><Text>Disconnect this phone</Text></TouchableOpacity></View>}
    <View style={styles.notice}><Text style={styles.noticeTitle}>Consent & safety</Text><Text style={styles.noticeCopy}>Send only to recipients with documented opt-in. The server must verify consent and STOP/unsubscribe suppression before leasing every message. This app's opt-in check is an additional safeguard, not the source of consent.</Text></View>
    <Text style={styles.footer}>Private Android build · Anntel</Text>
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  safe:{flex:1,backgroundColor:"#f4f6fb"}, page:{padding:22,paddingTop:36,gap:16},
  eyebrow:{color:"#5367d8",fontSize:11,fontWeight:"800",letterSpacing:2}, title:{fontSize:32,fontWeight:"800",color:"#111827"},
  subtitle:{color:"#667085",fontSize:14,lineHeight:21,marginTop:-8}, card:{backgroundColor:"#fff",borderRadius:18,padding:20,gap:12,borderWidth:1,borderColor:"#e8ebf2"},
  row:{flexDirection:"row",alignItems:"center",gap:9}, dot:{width:9,height:9,borderRadius:5},green:{backgroundColor:"#16a36a"},grey:{backgroundColor:"#98a2b3"},
  status:{color:"#344054",fontSize:13,fontWeight:"600"},label:{color:"#8993a4",fontSize:10,fontWeight:"800",letterSpacing:1.2,marginTop:8},
  metric:{fontSize:36,fontWeight:"800",color:"#111827"},heading:{fontSize:18,fontWeight:"800",color:"#111827"},copy:{color:"#667085",fontSize:13,lineHeight:20},
  input:{borderWidth:1,borderColor:"#d0d5dd",borderRadius:12,padding:14,color:"#101828"},button:{backgroundColor:"#4658d8",borderRadius:12,minHeight:50,alignItems:"center",justifyContent:"center"},
  buttonText:{color:"#fff",fontWeight:"800"},secondary:{borderWidth:1,borderColor:"#d0d5dd",borderRadius:12,padding:13,alignItems:"center"},
  notice:{backgroundColor:"#fff8e8",borderColor:"#f3dfae",borderWidth:1,borderRadius:15,padding:16,gap:6},noticeTitle:{color:"#805b10",fontWeight:"800"},noticeCopy:{color:"#725b2b",fontSize:12,lineHeight:18},
  footer:{textAlign:"center",color:"#98a2b3",fontSize:11,marginVertical:16}
});
