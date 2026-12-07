// 1. Imports
import { Redirect, Stack } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useAuth } from "../../context/AuthContext";

// 2. Seller Route Guard Layout
export default function SellerLayout() {
  const { session, isSeller, loading } = useAuth();

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#B95F85" />
      </View>
    );
  }

  if (!session) {
    return <Redirect href="/auth" />;
  }

  if (!isSeller) {
    return <Redirect href="/" />;
  }

  // 3. Seller Stack Screens
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: "#FFF0F5" },
        headerTintColor: "#8B4565",
        headerTitleStyle: { fontWeight: "bold" },
        contentStyle: { backgroundColor: "#FFF9FC" },
      }}
    >
      <Stack.Screen
        name="index"
        options={{ title: "Dashboard Seller" }}
      />
      <Stack.Screen
        name="product-form"
        options={{ title: "Form Produk" }}
      />
      <Stack.Screen
        name="branch-form"
        options={{ title: "Form Cabang" }}
      />
    </Stack>
  );
}

// 4. Styles
const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFF9FC",
  },
});
