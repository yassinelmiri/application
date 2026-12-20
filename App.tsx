import React, { useEffect, useRef, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { ActivityIndicator, Alert, PermissionsAndroid, Platform, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SvgUri } from "react-native-svg";
import { heartbeat, pairDevice, type DeviceCredentials } from "./src/api";
import SmsNative from "./modules/anntel-sms";
import { theme } from "./src/theme";

const API_URL_DEFAULT = (process.env.EXPO_PUBLIC_API_URL ?? "https://app.g-marketing.fr").replace(/\/+$/, "");
const API_URL_KEY = "anntel_sms_api_url";
const CREDENTIALS_KEY = "anntel_sms_device_credentials";
const STATS_KEY = "anntel_sms_session_stats";
type SessionStats = { sent: number; failed: number };
type QueueState = "starting" | "waiting" | "sending" | "error";

export default function App() {
  const [pairCode, setPairCode] = useState("");
  const [apiUrl, setApiUrl] = useState(API_URL_DEFAULT);
  const [apiUrlDraft, setApiUrlDraft] = useState(API_URL_DEFAULT);
  const [backgroundActive, setBackgroundActive] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState(false);
  const [deviceName, setDeviceName] = useState("Anntel Android");
  const [credentials, setCredentials] = useState<DeviceCredentials | null>(null);
  const [busy, setBusy] = useState(false);
  const [online, setOnline] = useState(false);
  const [smsPermission, setSmsPermission] = useState(false);
  const [status, setStatus] = useState("Téléphone non connecté");
  const [stats, setStats] = useState<SessionStats>({ sent: 0, failed: 0 });
  const [queueState, setQueueState] = useState<QueueState>("starting");
  const [queueMessage, setQueueMessage] = useState("En attente du démarrage de la passerelle…");
  const [lastQueueCheck, setLastQueueCheck] = useState<string | null>(null);
  const [currentRecipient, setCurrentRecipient] = useState("");
  const statsRef = useRef<SessionStats>({ sent: 0, failed: 0 });

  function recordStat(kind: keyof SessionStats) {
    const next = { ...statsRef.current, [kind]: statsRef.current[kind] + 1 };
    statsRef.current = next;
    setStats(next);
    void SecureStore.setItemAsync(STATS_KEY, JSON.stringify(next)).catch(() => {});
  }

  useEffect(() => {
    void SecureStore.getItemAsync(API_URL_KEY).then(saved => {
      if (saved && /^https:\/\//i.test(saved)) { const normalized = saved.replace(/\/+$/, ""); setApiUrl(normalized); setApiUrlDraft(normalized); }
    }).catch(() => {});
    void SecureStore.getItemAsync(STATS_KEY).then(raw => {
      if (!raw) return;
      try {
        const saved = JSON.parse(raw) as SessionStats;
        if (Number.isFinite(saved.sent) && Number.isFinite(saved.failed)) {
          const safe = { sent: Math.max(0, saved.sent), failed: Math.max(0, saved.failed) };
          statsRef.current = safe;
          setStats(safe);
        }
      } catch { void SecureStore.deleteItemAsync(STATS_KEY); }
    }).catch(() => {});
    if (Platform.OS === "android") {
      PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.SEND_SMS).then(setSmsPermission).catch(() => setSmsPermission(false));
      if (Number(Platform.Version) >= 33) PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS).then(setNotificationPermission).catch(() => setNotificationPermission(false));
      else setNotificationPermission(true);
    }
    let mounted = true;
    SecureStore.getItemAsync(CREDENTIALS_KEY).then(raw => {
      if (!mounted || !raw) return;
      try {
        const saved = JSON.parse(raw) as DeviceCredentials;
        if (saved.deviceId && saved.accessToken && Date.parse(saved.expiresAt) > Date.now()) {
          setCredentials(saved);
          setStatus("Session enregistrée · vérification de la connexion…");
        } else {
          void SecureStore.deleteItemAsync(CREDENTIALS_KEY);
          setStatus("Session expirée · veuillez refaire le jumelage");
        }
      } catch {
        void SecureStore.deleteItemAsync(CREDENTIALS_KEY);
        setStatus("Session invalide · veuillez refaire le jumelage");
      }
    }).catch(() => setStatus("Stockage sécurisé indisponible"));
    return () => { mounted = false; };
  }, []);

  async function testConnection(current = credentials) {
    if (!current) {
      setOnline(false);
      setStatus("Aucun téléphone jumelé");
      return;
    }
    if (Date.parse(current.expiresAt) <= Date.now()) {
      await SecureStore.deleteItemAsync(CREDENTIALS_KEY);
      setCredentials(null);
      setOnline(false);
      setStatus("Session expirée · veuillez refaire le jumelage");
      return;
    }
    setBusy(true);
    try {
      await heartbeat(apiUrl, current);
      setOnline(true);
      setStatus("Téléphone connecté · serveur joignable");
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("API 401:")) {
        await SecureStore.deleteItemAsync(CREDENTIALS_KEY);
        setCredentials(null);
        setOnline(false);
        setStatus("Token révoqué ou expiré · veuillez refaire le jumelage");
        return;
      }
      setOnline(false);
      setStatus(error instanceof Error ? error.message : "Échec de connexion au serveur");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!credentials) return;
    let active = true;
    const check = async () => {
      try {
        if (Date.parse(credentials.expiresAt) <= Date.now()) {
          await SecureStore.deleteItemAsync(CREDENTIALS_KEY);
          if (active) {
            setCredentials(null);
            setOnline(false);
            setStatus("Session expirée · veuillez refaire le jumelage");
          }
          return;
        }
        await heartbeat(apiUrl, credentials);
        if (active) {
          setOnline(true);
          setStatus("Téléphone connecté · dernière vérification réussie");
        }
      } catch (error) {
        if (error instanceof Error && error.message.startsWith("API 401:")) {
          await SecureStore.deleteItemAsync(CREDENTIALS_KEY);
          if (active) {
            setCredentials(null);
            setOnline(false);
            setStatus("Token révoqué ou expiré · veuillez refaire le jumelage");
          }
          return;
        }
        if (active) {
          setOnline(false);
          setStatus(error instanceof Error ? error.message : "Serveur injoignable");
        }
      }
    };
    void check();
    const timer = setInterval(check, 30000);
    return () => { active = false; clearInterval(timer); };
  }, [credentials, apiUrl]);


  async function enableSmsPermission() {
    if (Platform.OS !== "android") return;
    try {
      const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.SEND_SMS, {
        title: "Autorisation d’envoi SMS",
        message: "G-Marketing a besoin de l’autorisation SMS pour envoyer les messages de la file via la carte SIM de ce téléphone.",
        buttonPositive: "Autoriser",
        buttonNegative: "Annuler"
      });
      const granted = result === PermissionsAndroid.RESULTS.GRANTED;
      setSmsPermission(granted);
      if (granted && Number(Platform.Version) >= 33) {
        const notificationResult = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS, {
          title: "Notifications de la passerelle",
          message: "Autorisez les notifications pour suivre le service et entendre une alerte après chaque SMS transmis.",
          buttonPositive: "Autoriser", buttonNegative: "Plus tard"
        });
        setNotificationPermission(notificationResult === PermissionsAndroid.RESULTS.GRANTED);
      }
      setStatus(granted ? "Autorisation SMS accordée · démarrage de la file" : "Autorisation SMS refusée · aucun message ne sera envoyé");
      if (!granted) Alert.alert("Autorisation nécessaire", "Autorisez l’envoi SMS dans les paramètres Android pour utiliser cette passerelle.");
    } catch (error) {
      Alert.alert("Erreur", error instanceof Error ? error.message : "Impossible de demander l’autorisation SMS.");
    }
  }

  useEffect(() => {
    if (!credentials || !smsPermission) {
      setBackgroundActive(false);
      setQueueState("starting");
      setQueueMessage(!credentials ? "Jumelez le téléphone pour démarrer la file." : "Autorisez l’envoi SMS pour démarrer la file.");
      void SmsNative.stopBackgroundGateway().catch(() => {});
      return;
    }
    let active = true;
    setQueueState("starting");
    setQueueMessage("Démarrage du service Android en arrière-plan…");
    SmsNative.startBackgroundGateway(apiUrl, credentials.deviceId, credentials.accessToken)
      .then(() => {
        if (!active) return;
        setBackgroundActive(true);
        setLastQueueCheck(new Date().toISOString());
        setQueueState("waiting");
        setQueueMessage("Passerelle Android active. Les SMS continuent lorsque l’application est réduite.");
      })
      .catch(error => {
        if (!active) return;
        setBackgroundActive(false);
        setQueueState("error");
        setQueueMessage(error instanceof Error ? error.message : "Impossible de démarrer le service en arrière-plan.");
      });
    return () => { active = false; };
  }, [credentials, smsPermission, apiUrl]);

  async function enableNotifications() {
    if (Platform.OS !== "android" || Number(Platform.Version) < 33) { setNotificationPermission(true); return; }
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS, {
      title: "Notifications de la passerelle",
      message: "Autorisez les notifications et les alertes sonores après transmission des SMS.",
      buttonPositive: "Autoriser", buttonNegative: "Annuler"
    });
    setNotificationPermission(result === PermissionsAndroid.RESULTS.GRANTED);
  }

  async function saveApiUrl() {
    const normalized = apiUrlDraft.trim().replace(/\/+$/, "");
    if (!/^https:\/\//i.test(normalized)) { Alert.alert("URL invalide", "Utilisez une adresse HTTPS complète, par exemple https://app.g-marketing.fr"); return; }
    await SecureStore.setItemAsync(API_URL_KEY, normalized);
    setApiUrl(normalized);
    Alert.alert("URL enregistrée", "La passerelle utilisera cette adresse API.");
  }

  async function connect() {
    if (!/^https:\/\//i.test(apiUrl) && !/^http:\/\/localhost(:\d+)?$/i.test(apiUrl)) {
      Alert.alert("URL API invalide", "Utilisez une adresse HTTPS pour jumeler le téléphone.");
      return;
    }
    if (!pairCode.trim()) {
      Alert.alert("Code requis", "Saisissez le code de jumelage affiché sur le site.");
      return;
    }
    setBusy(true);
    try {
      const next = await pairDevice(apiUrl, pairCode.trim(), deviceName.trim() || "Anntel Android");
      await SecureStore.setItemAsync(CREDENTIALS_KEY, JSON.stringify(next));
      setCredentials(next);
      setPairCode("");
      setOnline(false);
      setStatus("Jumelage réussi · vérification de la connexion…");
    } catch (error) {
      Alert.alert("Échec du jumelage", error instanceof Error ? error.message : "Erreur inconnue");
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    await SmsNative.stopBackgroundGateway().catch(() => {});
    setBackgroundActive(false);
    try {
      await SecureStore.deleteItemAsync(CREDENTIALS_KEY);
      setCredentials(null);
      setOnline(false);
      setStatus("Téléphone déconnecté · révoquez-le aussi depuis le tableau de bord");
    } catch {
      Alert.alert("Erreur", "Impossible de supprimer les identifiants enregistrés.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.brand}>
          <SvgUri uri="https://app.g-marketing.fr/g-marketing.svg" width={190} height={76} />
          <Text style={styles.brandName}><Text style={styles.brandAccent}>G-</Text>Marketing</Text>
          <Text style={styles.brandSub}>PASSERELLE ANDROID</Text>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}><Text style={styles.statLabel}>SMS ENVOYÉS</Text><Text style={styles.statValue}>{stats.sent}</Text><Text style={styles.statHint}>Depuis cet appareil</Text></View>
          <View style={styles.statCard}><Text style={styles.statLabel}>ÉCHECS</Text><Text style={[styles.statValue, styles.statDanger]}>{stats.failed}</Text><Text style={styles.statHint}>Envois non aboutis</Text></View>
        </View>

        <View style={styles.header}>
          <Text style={styles.title}>Connexion du téléphone</Text>
          <View style={[styles.pill, online ? styles.pillOnline : styles.pillOffline]}>
            <View style={[styles.dot, online ? styles.dotOnline : styles.dotOffline]} />
            <Text style={styles.pillText}>{online ? "CONNECTÉ" : "HORS LIGNE"}</Text>
          </View>
        </View>
        <Text style={styles.subtitle}>Jumelage du téléphone Android et envoi des SMS en attente via la carte SIM.</Text>

        <View style={styles.queueCard}>
          <View style={styles.queueHeader}>
            <View style={styles.queueTitleWrap}>
              <Text style={styles.queueEyebrow}>TRAITEMENT AUTOMATIQUE</Text>
              <Text style={styles.queueTitle}>File SMS</Text>
            </View>
            <View style={[styles.queueBadge, queueState === "waiting" ? styles.queueBadgeReady : queueState === "sending" ? styles.queueBadgeSending : queueState === "error" ? styles.queueBadgeError : styles.queueBadgeIdle]}>
              <View style={[styles.dot, queueState === "waiting" ? styles.dotOnline : queueState === "error" ? styles.dotOffline : styles.dotSending]} />
              <Text style={styles.queueBadgeText}>{queueState === "waiting" ? "ACTIVE" : queueState === "sending" ? "ENVOI" : queueState === "error" ? "ERREUR" : "EN PAUSE"}</Text>
            </View>
          </View>
          <Text style={styles.queueMessage}>{queueMessage}</Text>
          {currentRecipient ? <Text style={styles.queueRecipient}>Destinataire : {currentRecipient}</Text> : null}
          <View style={styles.queueFooter}>
            <Text style={styles.queueMeta}>Contrôle : 5 s</Text>
            <Text style={styles.queueMeta}>{lastQueueCheck ? "Dernier contrôle : " + new Date(lastQueueCheck).toLocaleTimeString() : "Aucun contrôle effectué"}</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>État de la connexion</Text>
          <Text style={styles.label}>URL de la plateforme</Text>
          <TextInput value={apiUrlDraft} onChangeText={setApiUrlDraft} autoCapitalize="none" keyboardType="url" placeholder="https://app.g-marketing.fr" placeholderTextColor="#8792a5" style={styles.input} />
          <TouchableOpacity style={[styles.button, styles.secondaryButton]} onPress={() => void saveApiUrl()} disabled={busy}>
            <Text style={styles.buttonText}>Enregistrer l’URL</Text>
          </TouchableOpacity>
          <Text style={styles.status}>{status}</Text>
          <TouchableOpacity style={[styles.button, styles.secondaryButton]} onPress={() => void testConnection()} disabled={busy || !credentials}>
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Tester la connexion</Text>}
          </TouchableOpacity>
          {credentials ? (
            <>
              <Text style={styles.meta}>Appareil jumelé · {credentials.deviceId.slice(0, 8)}…</Text>
              {!smsPermission ? (
                <TouchableOpacity style={styles.button} onPress={() => void enableSmsPermission()} disabled={busy}>
                  <Text style={styles.buttonText}>Autoriser l’envoi SMS</Text>
                </TouchableOpacity>
              ) : (
                <>
                  <Text style={styles.meta}>Autorisation SMS active · service en arrière-plan {backgroundActive ? "actif" : "en cours de démarrage"}</Text>
                  <Text style={styles.meta}>Notifications : {notificationPermission ? "autorisées · alertes sonores" : "désactivées dans Android"}</Text>
                  {!notificationPermission ? (
                    <TouchableOpacity style={[styles.button, styles.secondaryButton]} onPress={() => void enableNotifications()} disabled={busy}>
                      <Text style={styles.buttonText}>Activer les notifications et le son</Text>
                    </TouchableOpacity>
                  ) : null}
                </>
              )}
              <TouchableOpacity style={[styles.button, styles.dangerButton]} onPress={() => void disconnect()} disabled={busy}>
                <Text style={styles.buttonText}>Déconnecter ce téléphone</Text>
              </TouchableOpacity>
            </>
          ) : (
            <Text style={styles.meta}>Aucun appareil jumelé pour le moment.</Text>
          )}
        </View>

        {!credentials && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Jumeler un téléphone</Text>
            <Text style={styles.label}>Nom de l’appareil</Text>
            <TextInput value={deviceName} onChangeText={setDeviceName} placeholder="Anntel Android" placeholderTextColor="#8792a5" style={styles.input} />
            <Text style={styles.label}>Code de jumelage</Text>
            <TextInput value={pairCode} onChangeText={setPairCode} placeholder="Saisir le code du site" placeholderTextColor="#8792a5" autoCapitalize="none" style={styles.input} />
            <TouchableOpacity style={styles.button} onPress={() => void connect()} disabled={busy}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Connecter le téléphone</Text>}
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.note}>
          <Text style={styles.noteTitle}>Passerelle SMS Android</Text>
          <Text style={styles.noteText}>Après autorisation SMS, l’application récupère les messages en attente toutes les 5 secondes et les envoie via la carte SIM. Le service Android continue le traitement lorsque l’application est réduite. Gardez la notification persistante active et évitez de forcer l’arrêt de l’application. Le statut « envoyé » signifie que le téléphone a transmis la demande au service SMS Android, pas que le destinataire a reçu le SMS.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  page: { padding: 22, paddingBottom: 42, flexGrow: 1 },
  brand: { alignItems: "center", marginTop: 20, marginBottom: 30, gap: 3 },
  logo: { width: 190, height: 76, marginBottom: 8 },
  statsRow: { flexDirection: "row", gap: 12, marginBottom: 22 },
  statCard: { flex: 1, minHeight: 104, padding: 15, borderRadius: 16, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border },
  statLabel: { color: theme.colors.textMuted, fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  statValue: { color: theme.colors.orangeBright, fontSize: 29, fontWeight: "900", marginTop: 8 },
  statDanger: { color: theme.colors.danger },
  statHint: { color: theme.colors.textSubtle, fontSize: 10, marginTop: 3 },
  brandMark: { width: 58, height: 58, borderRadius: 18, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  brandMarkText: { color: theme.colors.orange, fontSize: 44, fontWeight: "900", lineHeight: 48 },
  brandAccent: { color: theme.colors.orangeBright },
  brandName: { color: theme.colors.text, fontSize: 29, fontWeight: "900", letterSpacing: -1.1 },
  brandSub: { color: theme.colors.textSubtle, fontSize: 11, letterSpacing: 3, marginTop: 5 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  title: { color: theme.colors.text, fontSize: 22, fontWeight: "800", flexShrink: 1 },
  pill: { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20 },
  pillOnline: { backgroundColor: "#DCFCE7" },
  pillOffline: { backgroundColor: "#FEF3C7" },
  dot: { width: 7, height: 7, borderRadius: 8, marginRight: 7 },
  dotOnline: { backgroundColor: theme.colors.success },
  dotOffline: { backgroundColor: theme.colors.warning },
  pillText: { color: "#11151D", fontSize: 10, fontWeight: "800" },
  subtitle: { color: theme.colors.textMuted, lineHeight: 21, marginTop: 12, marginBottom: 22 },
  queueCard: { backgroundColor: "#151D2A", borderRadius: 20, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: "#344155" },
  queueHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  queueTitleWrap: { flex: 1 },
  queueEyebrow: { color: theme.colors.teal, fontSize: 9, fontWeight: "900", letterSpacing: 1.5, marginBottom: 5 },
  queueTitle: { color: theme.colors.text, fontSize: 20, fontWeight: "900" },
  queueBadge: { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20 },
  queueBadgeReady: { backgroundColor: "#12382F" },
  queueBadgeSending: { backgroundColor: "#263A58" },
  queueBadgeError: { backgroundColor: "#48232B" },
  queueBadgeIdle: { backgroundColor: "#303746" },
  dotSending: { backgroundColor: theme.colors.blue },
  queueBadgeText: { color: theme.colors.text, fontSize: 9, fontWeight: "900", letterSpacing: 0.8 },
  queueMessage: { color: theme.colors.text, fontSize: 13, lineHeight: 20, marginTop: 16 },
  queueRecipient: { color: theme.colors.blue, fontSize: 12, fontWeight: "700", marginTop: 8 },
  queueFooter: { borderTopWidth: 1, borderTopColor: "#344155", marginTop: 15, paddingTop: 12, flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", gap: 6 },
  queueMeta: { color: theme.colors.textSubtle, fontSize: 10 },
  card: { backgroundColor: theme.colors.surface, borderRadius: 18, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: theme.colors.border },
  cardTitle: { color: theme.colors.text, fontSize: 17, fontWeight: "800", marginBottom: 15 },
  status: { color: theme.colors.text, fontSize: 14, lineHeight: 21, marginBottom: 16 },
  label: { color: theme.colors.textMuted, fontSize: 12, fontWeight: "700", marginBottom: 7, marginTop: 8 },
  input: { backgroundColor: theme.colors.surfaceElevated, color: theme.colors.text, borderRadius: 10, borderWidth: 1, borderColor: theme.colors.border, paddingHorizontal: 13, paddingVertical: 13, marginBottom: 8 },
  button: { backgroundColor: theme.colors.orange, borderRadius: 11, minHeight: 48, alignItems: "center", justifyContent: "center", paddingHorizontal: 14, marginTop: 10 },
  secondaryButton: { backgroundColor: theme.colors.surfaceElevated },
  dangerButton: { backgroundColor: theme.colors.danger },
  buttonText: { color: "#101318", fontSize: 14, fontWeight: "800" },
  meta: { color: theme.colors.textSubtle, fontSize: 12, marginTop: 14 },
  note: { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 14, padding: 16, marginTop: 2 },
  noteTitle: { color: theme.colors.orangeBright, fontSize: 13, fontWeight: "800", marginBottom: 7 },
  noteText: { color: theme.colors.textMuted, fontSize: 12, lineHeight: 19 }
});
