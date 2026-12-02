import { useCallback, useLayoutEffect, useState } from "react";

export type MessageListDensity = "default" | "compact" | "extra-compact";

const STORAGE_KEY = "mailflare-message-list-density";
const CHANGE_EVENT = "mailflare:message-list-density-changed";

export function isMessageListDensity(value: string): value is MessageListDensity {
	return value === "default" || value === "compact" || value === "extra-compact";
}

export function readMessageListDensity(): MessageListDensity {
	try {
		const saved = localStorage.getItem(STORAGE_KEY);
		return saved && isMessageListDensity(saved) ? saved : "default";
	} catch {
		return "default";
	}
}

export function useMessageListDensity(): [MessageListDensity, (density: MessageListDensity) => void] {
	const [density, setDensity] = useState<MessageListDensity>("default");

	useLayoutEffect(() => {
		const sync = () => setDensity(readMessageListDensity());
		sync();
		window.addEventListener(CHANGE_EVENT, sync);
		window.addEventListener("storage", sync);
		return () => {
			window.removeEventListener(CHANGE_EVENT, sync);
			window.removeEventListener("storage", sync);
		};
	}, []);

	const update = useCallback((next: MessageListDensity) => {
		try {
			localStorage.setItem(STORAGE_KEY, next);
		} catch {
			// The preference still applies until this page is closed.
		}
		setDensity(next);
		window.dispatchEvent(new Event(CHANGE_EVENT));
	}, []);

	return [density, update];
}
