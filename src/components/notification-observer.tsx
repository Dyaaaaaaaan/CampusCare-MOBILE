import { useAuth } from "@/store/auth-context";
import {
  addNotificationResponseReceivedListener,
  getLastNotificationResponseAsync,
} from "expo-notifications";
import type { NotificationResponse } from "expo-notifications";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";

type PendingResponse = { notificationId: string; reportId: string };

export default function NotificationObserver() {
  const router = useRouter();
  const { isLoading, user } = useAuth();
  const [pendingResponse, setPendingResponse] = useState<PendingResponse | null>(null);
  const handledNotificationId = useRef<string | null>(null);

  useEffect(() => {
    let active = true;

    function queueResponse(response: NotificationResponse) {
      const notificationId = response.notification.request.identifier;
      if (handledNotificationId.current === notificationId) return;

      const reportId = response.notification.request.content.data?.reportId;
      if (typeof reportId !== "string") {
        handledNotificationId.current = notificationId;
        return;
      }

      setPendingResponse({ notificationId, reportId });
    }

    const subscription = addNotificationResponseReceivedListener(
      queueResponse,
    );

    void getLastNotificationResponseAsync()
      .then((response) => {
        if (active && response) queueResponse(response);
      })
      .catch(() => undefined);

    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (
      isLoading ||
      !user ||
      !pendingResponse ||
      handledNotificationId.current === pendingResponse.notificationId
    ) {
      return;
    }

    handledNotificationId.current = pendingResponse.notificationId;
    router.push({ pathname: "/detail", params: { id: pendingResponse.reportId } });
  }, [isLoading, pendingResponse, router, user]);

  return null;
}
