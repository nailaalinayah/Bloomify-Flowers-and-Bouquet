import { useState, type ReactNode } from "react";
import {
  Image,
  StyleSheet,
  View,
  type ImageStyle,
  type StyleProp,
  type ViewStyle,
} from "react-native";

type ProductImageProps = {
  imageUrl: string;
  productId: string;
  imageStyle: StyleProp<ImageStyle>;
  fallbackStyle: StyleProp<ViewStyle>;
  fallbackContent: ReactNode;
};

function safeImageUrlForLog(value: string): string {
  const normalized = value.trim().toLowerCase();
  if (normalized.startsWith("data:")) return "data:[redacted]";
  if (normalized.startsWith("file://")) return "file://[local-image]";
  if (normalized.startsWith("content://")) return "content://[local-image]";
  if (normalized.startsWith("ph://")) return "ph://[local-image]";
  if (normalized.startsWith("blob:")) return "blob:[local-image]";

  return value
    .replace(/\/\/[^/@]+@/, "//[redacted]@")
    .split(/[?#]/, 1)[0];
}

export function ProductImage({
  imageUrl,
  productId,
  imageStyle,
  fallbackStyle,
  fallbackContent,
}: ProductImageProps) {
  const [failedUrl, setFailedUrl] = useState("");

  if (!imageUrl || failedUrl === imageUrl) {
    return (
      <View style={[styles.fallback, fallbackStyle]}>{fallbackContent}</View>
    );
  }

  return (
    <Image
      source={{ uri: imageUrl }}
      style={imageStyle}
      resizeMode="cover"
      onError={(event) => {
        if (__DEV__) {
          console.warn("[Bloomify image] Image failed to load", {
            productId,
            imageUrl: safeImageUrlForLog(imageUrl),
            error: safeImageUrlForLog(event.nativeEvent.error),
          });
        }
        setFailedUrl(imageUrl);
      }}
    />
  );
}

const styles = StyleSheet.create({
  fallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F6EAF0",
  },
});
