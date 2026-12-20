import { Stack } from "expo-router";

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
        animationDuration: 200,
        contentStyle: { backgroundColor: "#F4F8FC" },
      }}
    >
      <Stack.Screen name="splash" />
      <Stack.Screen name="login" />
    </Stack>
  );
}
