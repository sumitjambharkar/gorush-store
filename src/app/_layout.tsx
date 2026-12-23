import { useEffect } from "react";
import { Alert } from "react-native";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { StatusBar } from "expo-status-bar";
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from "@expo-google-fonts/plus-jakarta-sans";
import { ThemeProvider, useTheme } from "@/theme";
import { useAuthStore } from "@/store";
import { setSessionExpiredHandler } from "@/api/client";
import { resetTo } from "@/utils/nav";

SplashScreen.preventAutoHideAsync().catch(() => {});

// Several requests can fail together with the same expired token: sign out once.
let signingOut = false;

async function handleSessionExpired() {
  if (signingOut) return;
  signingOut = true;
  try {
    await useAuthStore.getState().signOut();
  } catch {
    // still send them to Login below
  } finally {
    signingOut = false;
  }
  resetTo("/(auth)/login");
  Alert.alert("Session expired", "Please log in again to continue.");
}

function RootStack() {
  const { colors, scheme } = useTheme();

  useEffect(() => setSessionExpiredHandler(handleSessionExpired), []);
  return (
    <>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  const hasHydrated = useAuthStore((s) => s.hasHydrated);
  const hydrate = useAuthStore((s) => s.hydrate);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const ready = fontsLoaded && hasHydrated;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
        <ThemeProvider>
          <RootStack />
        </ThemeProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
