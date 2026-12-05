import React, { useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { ActivityIndicator, Alert, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { heartbeat, pairDevice, type DeviceCredentials } from "./src/api";

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "https://marketing.anntel.fr").replace(/\/+$/, "");
const CREDENTIALS_KEY = "anntel_sms_device_credentials";

export default function App() {
  const [pairCode, setPairCode] = useState("");
  const [deviceName, setDeviceName] = useState("Anntel Android");
  const [credentials, setCredentials] = useState<DeviceCredentials | null>(null);
  const [busy, setBusy] = useState(false);
  const [online, setOnline] = useState(false);
  const [status, setStatus] = useState("Téléphone non connecté");

  useEffect(() => {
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
          <Text style={styles.brandName}>ANNTEL</Text>
          <Text style={styles.brandSub}>PASSERELLE ANDROID</Text>
        </View>

        <View style={styles.header}>
          <Text style={styles.title}>Connexion du téléphone</Text>
          <View style={[styles.pill, online ? styles.pillOnline : styles.pillOffline]}>
            <View style={[styles.dot, online ? styles.dotOnline : styles.dotOffline]} />
            <Text style={styles.pillText}>{online ? "CONNECTÉ" : "HORS LIGNE"}</Text>
          </View>
        </View>
        <Text style={styles.subtitle}>Cette application sert uniquement à jumeler le téléphone et vérifier sa connexion avec le serveur.</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>État de la connexion</Text>
          <Text style={styles.status}>{status}</Text>
          <TouchableOpacity style={[styles.button, styles.secondaryButton]} onPress={() => void testConnection()} disabled={busy || !credentials}>
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Tester la connexion</Text>}
          </TouchableOpacity>
          {credentials ? (
            <>
              <Text style={styles.meta}>Appareil jumelé · {credentials.deviceId.slice(0, 8)}…</Text>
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
          <Text style={styles.noteTitle}>Mode connexion uniquement</Text>
          <Text style={styles.noteText}>Aucun SMS n’est envoyé depuis cette application. Aucun message n’est récupéré depuis une file d’attente. Le téléphone envoie uniquement un signal de présence au serveur.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#101827" },
  page: { padding: 22, paddingBottom: 42, flexGrow: 1 },
  brand: { alignItems: "center", marginTop: 24, marginBottom: 34 },
  brandName: { color: "#fff", fontSize: 30, fontWeight: "900", letterSpacing: 4 },
  brandSub: { color: "#91a0b7", fontSize: 11, letterSpacing: 3, marginTop: 5 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  title: { color: "#fff", fontSize: 22, fontWeight: "800", flexShrink: 1 },
  pill: { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20 },
  pillOnline: { backgroundColor: "#123c35" },
  pillOffline: { backgroundColor: "#3b2c21" },
  dot: { width: 7, height: 7, borderRadius: 8, marginRight: 7 },
  dotOnline: { backgroundColor: "#34d399" },
  dotOffline: { backgroundColor: "#f59e0b" },
  pillText: { color: "#fff", fontSize: 10, fontWeight: "800" },
  subtitle: { color: "#aab6c8", lineHeight: 21, marginTop: 12, marginBottom: 22 },
  card: { backgroundColor: "#1b2638", borderRadius: 18, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: "#2b3a50" },
  cardTitle: { color: "#fff", fontSize: 17, fontWeight: "800", marginBottom: 15 },
  status: { color: "#d5deeb", fontSize: 14, lineHeight: 21, marginBottom: 16 },
  label: { color: "#b9c5d6", fontSize: 12, fontWeight: "700", marginBottom: 7, marginTop: 8 },
  input: { backgroundColor: "#111c2c", color: "#fff", borderRadius: 10, borderWidth: 1, borderColor: "#3a4a61", paddingHorizontal: 13, paddingVertical: 13, marginBottom: 8 },
  button: { backgroundColor: "#6757d9", borderRadius: 11, minHeight: 48, alignItems: "center", justifyContent: "center", paddingHorizontal: 14, marginTop: 10 },
  secondaryButton: { backgroundColor: "#3d668f" },
  dangerButton: { backgroundColor: "#8d3d4b" },
  buttonText: { color: "#fff", fontSize: 14, fontWeight: "800" },
  meta: { color: "#91a0b7", fontSize: 12, marginTop: 14 },
  note: { backgroundColor: "#172b32", borderColor: "#28504d", borderWidth: 1, borderRadius: 14, padding: 16, marginTop: 2 },
  noteTitle: { color: "#7ce0c2", fontSize: 13, fontWeight: "800", marginBottom: 7 },
  noteText: { color: "#c0d5d0", fontSize: 12, lineHeight: 19 }
});
