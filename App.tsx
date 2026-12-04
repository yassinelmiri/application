import React, { useEffect, useRef, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { ActivityIndicator, Alert, Image, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import AnntelSms from "./modules/anntel-sms";
import { pairDevice, claimNextMessage, reportMessageStatus, type DeviceCredentials } from "./src/api";
import { StatCard } from "./src/components/StatCard";
import { theme } from "./src/theme";

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "https://marketing.anntel.fr").replace(/\/+$/, "");
const CREDENTIALS_KEY = "anntel_sms_device_credentials";
const STATS_KEY = "anntel_sms_local_stats";
const BACKGROUND_KEY = "anntel_sms_background_enabled";
const SMS_PERMISSION_ASKED_KEY = "anntel_sms_permission_asked";
const BRAND_LOGO = "data:image/jpeg;base64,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";

function isValidPhone(value: string): boolean {
  return /^\+[1-9][0-9]{7,14}$/.test(value);
}

export default function App() {
  const [pairCode, setPairCode] = useState("");
  const [deviceName, setDeviceName] = useState("Anntel Android");
  const [credentials, setCredentials] = useState<DeviceCredentials | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("Not connected");
  const [stats, setStats] = useState({ sent: 0, failed: 0, rejected: 0 });
  const statsRef = useRef(stats);
  const [serverOnline, setServerOnline] = useState(false);
  const [backgroundEnabled, setBackgroundEnabled] = useState(false);

  useEffect(() => { SecureStore.getItemAsync(STATS_KEY).then(raw => { if (raw) { const parsed = JSON.parse(raw); const restored = { sent: Number(parsed.sent)||0, failed: Number(parsed.failed)||0, rejected: Number(parsed.rejected)||0 }; statsRef.current = restored; setStats(restored); } }).catch(() => {}); }, []);
  async function recordStat(kind: "sent" | "failed" | "rejected") { const next = { ...statsRef.current, [kind]: statsRef.current[kind] + 1 }; statsRef.current = next; setStats(next); await SecureStore.setItemAsync(STATS_KEY, JSON.stringify(next)); }
  async function resetStats() { Alert.alert("Réinitialiser les statistiques ?", "Les compteurs enregistrés sur ce téléphone seront remis à zéro.", [{ text: "Annuler", style: "cancel" }, { text: "Réinitialiser", style: "destructive", onPress: () => { const empty = { sent: 0, failed: 0, rejected: 0 }; statsRef.current = empty; setStats(empty); void SecureStore.setItemAsync(STATS_KEY, JSON.stringify(empty)); } }]); }

  useEffect(() => {
    let active = true;
    SecureStore.getItemAsync(SMS_PERMISSION_ASKED_KEY).then(async asked => {
      if (!active || asked === "yes") return;
      await SecureStore.setItemAsync(SMS_PERMISSION_ASKED_KEY, "yes");
      try {
        const permission = await AnntelSms.requestPermissionAsync();
        if (active && !permission.granted) setStatus("SMS permission denied · allow SMS in Android app settings to send");
      } catch {
        if (active) setStatus("SMS permission unavailable · check Android app settings");
      }
    }).catch(() => {});
    SecureStore.getItemAsync(BACKGROUND_KEY).then(value => { if (active) setBackgroundEnabled(value === "yes"); }).catch(() => {});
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

  useEffect(() => {
    if (!credentials || !backgroundEnabled) {
      void AnntelSms.stopQueueServiceAsync().catch(() => {});
      return;
    }
    let active = true;
    void AnntelSms.requestNotificationPermissionAsync().then(permission => {
      if (!active) return;
      if (!permission.granted) {
        setBackgroundEnabled(false);
        void SecureStore.setItemAsync(BACKGROUND_KEY, "no");
        setStatus("Notifications denied · background mode disabled");
        return;
      }
      return AnntelSms.startQueueServiceAsync();
    }).catch(() => setStatus("Background service unavailable · keep app open"));
    return () => { active = false; };
  }, [credentials, backgroundEnabled]);

  async function toggleBackground() {
    if (backgroundEnabled) {
      setBackgroundEnabled(false);
      await SecureStore.setItemAsync(BACKGROUND_KEY, "no");
      await AnntelSms.stopQueueServiceAsync().catch(() => {});
      setStatus("Background mode disabled · queue checks while app is open");
      return;
    }
    try {
      const permission = await AnntelSms.requestNotificationPermissionAsync();
      if (!permission.granted) {
        Alert.alert("Notifications required", "Allow notifications in Android settings to show the persistent background-service notification.");
        return;
      }
      await SecureStore.setItemAsync(BACKGROUND_KEY, "yes");
      setBackgroundEnabled(true);
      setStatus("Background mode enabled · Android may still apply battery restrictions");
    } catch {
      Alert.alert("Background mode unavailable", "Could not start the Android background service.");
    }
  }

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
      try { await AnntelSms.stopQueueServiceAsync(); } catch { /* Continue clearing local credentials. */ }
      setCredentials(null);
      setServerOnline(false);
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
          try { await AnntelSms.stopQueueServiceAsync(); } catch { /* Service may already be stopped. */ }
          if (!stopped) {
            setCredentials(null);
            setServerOnline(false);
            setStatus("Device session expired · pair again");
          }
          return;
        }
        const job = await claimNextMessage(API_URL, credentials);
        if (!stopped) setServerOnline(true);
        if (job && !stopped) {
          if (!job.id) {
            setStatus("Queue error · job has no message ID");
          } else if (job.optIn !== true || !isValidPhone(job.phoneE164) || !job.body?.trim() ||
            !job.leaseExpiresAt || new Date(job.leaseExpiresAt).getTime() <= Date.now()) {
            await reportMessageStatus(API_URL, credentials, job.id, "rejected", "Invalid job, expired lease, or missing explicit opt-in");
            await recordStat("rejected");
            setStatus("Connected · invalid, expired, or non-consented job rejected");
          } else {
            let submittedResult: string | null = null;
            try {
              submittedResult = await AnntelSms.sendSmsAsync(job.phoneE164, job.body);
            } catch (e) {
              const detail = e instanceof Error ? e.message : "SMS failed";
              await recordStat("failed");
              try { await reportMessageStatus(API_URL, credentials, job.id, "failed", detail); }
              catch { /* Lease expiry is handled server-side without blind resend. */ }
              setStatus("Connected · last message failed");
            }
            if (submittedResult) {
              await recordStat("sent");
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
            setServerOnline(false);
            setStatus("Device token revoked or expired · pair again");
          }
          return;
        }
        if (!stopped) { setServerOnline(false); setStatus(e instanceof Error ? e.message : "Backend connection error"); }
      }
      if (!stopped) timer = setTimeout(poll, 15000);
    };
    void poll();
    return () => { stopped = true; if (timer) clearTimeout(timer); };
  }, [credentials]);

  return <SafeAreaView style={styles.safe}><StatusBar style="light" /><ScrollView contentContainerStyle={styles.page}>
    <View style={styles.brand}><Image source={{ uri: BRAND_LOGO }} style={styles.logo} resizeMode="contain" /><Text style={styles.brandName}>G-MARKETING</Text><Text style={styles.brandSub}>SMS CAMPAIGN GATEWAY</Text></View>
    <View style={styles.topline}><Text style={styles.title}>Tableau de bord</Text><View style={styles.connection}><View style={[styles.dot, serverOnline ? styles.green : styles.orange]} /><Text style={styles.connectionText}>{serverOnline ? "EN LIGNE" : "HORS LIGNE"}</Text></View></View>
    <Text style={styles.subtitle}>Votre téléphone Android connecté à Anntel Marketing.</Text>
    <View style={styles.statsHeader}><Text style={styles.sectionTitle}>Statistiques d’envoi</Text><TouchableOpacity onPress={resetStats}><Text style={styles.resetText}>Réinitialiser</Text></TouchableOpacity></View>
    <View style={styles.statsGrid}>
      <View style={styles.statsRow}>
        <StatCard label="ENVOYÉS" value={stats.sent} hint="Acceptés par Android" tone="success" />
        <StatCard label="ÉCHECS" value={stats.failed} hint="Envoi non accepté" tone="danger" />
      </View>
      <View style={styles.statsRow}>
        <StatCard label="REJETÉS" value={stats.rejected} hint="Consentement ou données invalides" tone="neutral" />
        <StatCard label="TAUX ACCEPTÉ" value={((stats.sent + stats.failed + stats.rejected) ? Math.round(stats.sent / (stats.sent + stats.failed + stats.rejected) * 100) : 0) + "%"} hint="Part acceptée par Android" tone="orange" />
      </View>
    </View>
    <Text style={styles.statsFootnote}>Compteurs locaux sur cet appareil · l’acceptation Android ne confirme pas la livraison au destinataire.</Text>
    <View style={styles.card}>
      <View style={styles.row}><View style={[styles.dot, credentials ? styles.green : styles.orange]} /><Text style={styles.status}>{status}</Text></View>
      {!credentials ? <><Text style={styles.heading}>Connecter cet appareil</Text><Text style={styles.copy}>Créez un code d’association à usage unique depuis votre dashboard, puis saisissez-le ici.</Text>
      <TextInput value={deviceName} onChangeText={setDeviceName} placeholder="Nom de l'appareil" placeholderTextColor="#9b938a" autoCapitalize="words" style={styles.input} />
      <TextInput value={pairCode} onChangeText={setPairCode} placeholder="Code d'association" placeholderTextColor="#9b938a" autoCapitalize="characters" autoCorrect={false} style={styles.input} />
      <TouchableOpacity style={styles.button} onPress={connect} disabled={busy}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Connecter le téléphone</Text>}</TouchableOpacity></> :
      <><Text style={styles.heading}>Appareil associé</Text><Text style={styles.copy}>Vérification de la file toutes les 15 secondes lorsque l’application fonctionne. Activez le mode arrière-plan seulement si vous souhaitez garder le service Android actif.</Text><TouchableOpacity style={styles.secondary} onPress={toggleBackground}><Text style={styles.secondaryText}>{backgroundEnabled ? "Désactiver le mode arrière-plan" : "Activer le mode arrière-plan"}</Text></TouchableOpacity><Text style={styles.copy}>{backgroundEnabled ? "Mode arrière-plan activé · notification persistante affichée." : "Mode arrière-plan désactivé · consommation réduite."}</Text><TouchableOpacity style={styles.secondary} onPress={disconnect} disabled={busy}><Text style={styles.secondaryText}>Déconnecter cet appareil</Text></TouchableOpacity></>}
    </View>
    <View style={styles.info}><Text style={styles.infoTitle}>Connexion & envoi automatique</Text><Text style={styles.infoCopy}>Les SMS partent via la carte SIM et le réseau mobile, sans Wi-Fi. Internet (Wi-Fi ou 4G) reste nécessaire pour récupérer les campagnes et synchroniser les statistiques. Le mode arrière-plan est facultatif et affiche une notification persistante lorsqu’il est activé. Android peut limiter le service selon les réglages batterie ou un arrêt forcé. Android peut toutefois arrêter le service après un Force Stop, une restriction batterie ou selon le fabricant; rouvrez l’application pour reprendre.</Text></View>
    <View style={styles.info}><Text style={styles.infoTitle}>Protection des destinataires</Text><Text style={styles.infoCopy}>Envoi uniquement aux contacts avec consentement SMS explicite. Le serveur doit revérifier le consentement et les désinscriptions STOP avant chaque attribution.</Text></View>
    <Text style={styles.footer}>G-Marketing · Anntel Marketing · Version privée Android</Text>
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  safe:{flex:1,backgroundColor:theme.colors.background}, page:{padding:20,paddingTop:24,paddingBottom:36,gap:16},
  brand:{alignItems:"center",paddingVertical:10,gap:3},logo:{width:164,height:114},brandName:{color:"#fff",fontSize:22,fontWeight:"900",letterSpacing:1.5},brandSub:{color:"#f28a16",fontSize:10,fontWeight:"800",letterSpacing:2},
  topline:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:8},title:{fontSize:25,fontWeight:"900",color:"#fff"},subtitle:{color:"#b7a99f",fontSize:13,lineHeight:20,marginTop:-10},
  connection:{flexDirection:"row",alignItems:"center",gap:7,backgroundColor:"#2a1b12",paddingHorizontal:11,paddingVertical:8,borderRadius:20},connectionText:{color:"#f6a13a",fontSize:10,fontWeight:"900",letterSpacing:1},
  statsHeader:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:2},sectionTitle:{color:theme.colors.text,fontSize:16,fontWeight:"900"},resetText:{color:theme.colors.orangeBright,fontSize:12,fontWeight:"800"},statsGrid:{gap:9},statsRow:{flexDirection:"row",gap:9},statsFootnote:{color:theme.colors.textSubtle,fontSize:10,lineHeight:15,marginTop:-8},
  card:{backgroundColor:theme.colors.surfaceElevated,borderRadius:18,padding:18,gap:13,borderWidth:1,borderColor:theme.colors.border},row:{flexDirection:"row",alignItems:"center",gap:9},dot:{width:9,height:9,borderRadius:5},green:{backgroundColor:"#2bc47d"},orange:{backgroundColor:"#ef8b25"},
  status:{color:"#e8ddd4",fontSize:12,fontWeight:"700",flex:1},heading:{fontSize:18,fontWeight:"900",color:"#fff"},copy:{color:"#b8a99e",fontSize:13,lineHeight:20},
  input:{borderWidth:1,borderColor:"#59402e",backgroundColor:"#19120e",borderRadius:12,padding:14,color:"#fff"},button:{backgroundColor:theme.colors.orange,borderRadius:12,minHeight:50,alignItems:"center",justifyContent:"center"},buttonText:{color:"#1c1108",fontWeight:"900"},
  secondary:{borderWidth:1,borderColor:"#8a4b20",borderRadius:12,padding:13,alignItems:"center"},secondaryText:{color:"#ffad57",fontWeight:"800"},
  info:{backgroundColor:"#211912",borderColor:"#5a371d",borderWidth:1,borderRadius:15,padding:15,gap:6},infoTitle:{color:"#ff9b32",fontWeight:"900"},infoCopy:{color:"#c4b5a9",fontSize:12,lineHeight:18},
  footer:{textAlign:"center",color:"#806f62",fontSize:10,marginVertical:12}
});