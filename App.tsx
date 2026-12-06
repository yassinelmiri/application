import React, { useEffect, useRef, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { ActivityIndicator, Alert, PermissionsAndroid, Platform, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SvgUri } from "react-native-svg";
import { heartbeat, pairDevice, claimNextSms, reportSmsStatus, type DeviceCredentials } from "./src/api";
import SmsNative from "./modules/anntel-sms";
import { theme } from "./src/theme";

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "https://marketing.anntel.fr").replace(/\/+$/, "");
const CREDENTIALS_KEY = "anntel_sms_device_credentials";
const STATS_KEY = "anntel_sms_session_stats";
type SessionStats = { sent: number; failed: number };

export default function App() {
  const [pairCode, setPairCode] = useState("");
  const [deviceName, setDeviceName] = useState("Anntel Android");
  const [credentials, setCredentials] = useState<DeviceCredentials | null>(null);
  const [busy, setBusy] = useState(false);
  const [online, setOnline] = useState(false);
  const [smsPermission, setSmsPermission] = useState(false);
  const [status, setStatus] = useState("Téléphone non connecté");
  const [stats, setStats] = useState<SessionStats>({ sent: 0, failed: 0 });
  const statsRef = useRef<SessionStats>({ sent: 0, failed: 0 });

  function recordStat(kind: keyof SessionStats) {
    const next = { ...statsRef.current, [kind]: statsRef.current[kind] + 1 };
    statsRef.current = next;
    setStats(next);
    void SecureStore.setItemAsync(STATS_KEY, JSON.stringify(next)).catch(() => {});
  }

  useEffect(() => {
    if (Platform.OS === "android") {
      PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.SEND_SMS).then(setSmsPermission).catch(() => setSmsPermission(false));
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
      await heartbeat(API_URL, current);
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
        await heartbeat(API_URL, credentials);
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
  }, [credentials]);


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
      setStatus(granted ? "Autorisation SMS accordée · démarrage de la file" : "Autorisation SMS refusée · aucun message ne sera envoyé");
      if (!granted) Alert.alert("Autorisation nécessaire", "Autorisez l’envoi SMS dans les paramètres Android pour utiliser cette passerelle.");
    } catch (error) {
      Alert.alert("Erreur", error instanceof Error ? error.message : "Impossible de demander l’autorisation SMS.");
    }
  }

  useEffect(() => {
    if (!credentials || !smsPermission) return;
    let active = true;
    let processing = false;

    const processQueue = async () => {
      if (!active || processing) return;
      processing = true;
      try {
        const message = await claimNextSms(API_URL, credentials);
        if (!message || !active) return;
        try {
          await SmsNative.sendSms(message.to_number, message.body);
        } catch (error) {
          const reason = error instanceof Error ? error.message : "Échec de l’envoi SMS";
          try {
            await reportSmsStatus(API_URL, credentials, message.id, "failed", reason);
          } catch {
            if (active) { recordStat("failed"); setStatus("Échec SMS · mise à jour du serveur impossible · " + message.to_number); }
            return;
          }
          if (active) { recordStat("failed"); setStatus("Échec d’envoi SMS · " + message.to_number + " · " + reason); }
          return;
        }

        try {
          await reportSmsStatus(API_URL, credentials, message.id, "sent");
          if (active) { recordStat("sent"); setStatus("SMS transmis au service SMS du téléphone · " + message.to_number); }
        } catch {
          if (active) { recordStat("sent"); setStatus("SMS transmis au téléphone, mais statut non confirmé par le serveur · " + message.to_number); }
        }
      } catch (error) {
        if (active) setStatus(error instanceof Error ? error.message : "Impossible de récupérer la file SMS");
      } finally {
        processing = false;
      }
    };

    void processQueue();
    const timer = setInterval(() => { void processQueue(); }, 5000);
    return () => { active = false; clearInterval(timer); };
  }, [credentials, smsPermission]);

  async function connect() {
    if (!/^https:\/\//i.test(API_URL) && !/^http:\/\/localhost(:\d+)?$/i.test(API_URL)) {
      Alert.alert("URL API invalide", "Utilisez une adresse HTTPS pour jumeler le téléphone.");
      return;
    }
    if (!pairCode.trim()) {
      Alert.alert("Code requis", "Saisissez le code de jumelage affiché sur le site.");
      return;
    }
    setBusy(true);
    try {
      const next = await pairDevice(API_URL, pairCode.trim(), deviceName.trim() || "Anntel Android");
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
          <SvgUri uri="https://marketing.anntel.fr/g-marketing.svg" width={190} height={76} />
          <Text style={styles.brandName}><Text style={styles.brandAccent}>G-</Text>Marketing</Text>
          <Text style={styles.brandSub}>PASSERELLE ANDROID</Text>
        </View>

        <View style={styles.statsRow}>\n          <View style={styles.statCard}><Text style={styles.statLabel}>SMS ENVOYÉS</Text><Text style={styles.statValue}>{stats.sent}</Text><Text style={styles.statHint}>Depuis cet appareil</Text></View>\n          <View style={styles.statCard}><Text style={styles.statLabel}>ÉCHECS</Text><Text style={[styles.statValue, styles.statDanger]}>{stats.failed}</Text><Text style={styles.statHint}>Envois non aboutis</Text></View>\n        </View>\n\n        <View style={styles.header}>
          <Text style={styles.title}>Connexion du téléphone</Text>
          <View style={[styles.pill, online ? styles.pillOnline : styles.pillOffline]}>
            <View style={[styles.dot, online ? styles.dotOnline : styles.dotOffline]} />
            <Text style={styles.pillText}>{online ? "CONNECTÉ" : "HORS LIGNE"}</Text>
          </View>
        </View>
        <Text style={styles.subtitle}>Jumelage du téléphone Android et envoi des SMS en attente via la carte SIM.</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>État de la connexion</Text>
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
                <Text style={styles.meta}>Autorisation SMS active · file vérifiée toutes les 5 secondes</Text>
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
          <Text style={styles.noteText}>Après autorisation SMS, l’application récupère les messages en attente toutes les 5 secondes et les envoie via la carte SIM. Gardez l’application ouverte pendant l’envoi des campagnes. Le statut « envoyé » signifie que le téléphone a transmis la demande au service SMS Android, pas que le destinataire a reçu le SMS.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  page: { padding: 22, paddingBottom: 42, flexGrow: 1 },
  brand: { alignItems: "center", marginTop: 20, marginBottom: 30, gap: 3 },\n  logo: { width: 190, height: 76, marginBottom: 8 },\n  statsRow: { flexDirection: "row", gap: 12, marginBottom: 22 },\n  statCard: { flex: 1, minHeight: 104, padding: 15, borderRadius: 16, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border },\n  statLabel: { color: theme.colors.textMuted, fontSize: 10, fontWeight: "900", letterSpacing: 1 },\n  statValue: { color: theme.colors.orangeBright, fontSize: 29, fontWeight: "900", marginTop: 8 },\n  statDanger: { color: theme.colors.danger },\n  statHint: { color: theme.colors.textSubtle, fontSize: 10, marginTop: 3 },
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
