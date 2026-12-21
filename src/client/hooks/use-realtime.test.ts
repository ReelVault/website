import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import { getResyncState, onResyncReset, realtimeConnection, setRealtimeConnectionAllowed } from "@/client/hooks/use-realtime";

class FakeWebSocket {
	static instances: FakeWebSocket[] = [];
	static readonly OPEN = 1;

	readonly url: string;
	readyState = 0;
	readonly sent: string[] = [];
	private readonly listeners = new Map<string, Set<(event: unknown) => void>>();

	constructor(url: string) {
		this.url = url;
		FakeWebSocket.instances.push(this);
	}

	addEventListener(type: string, callback: (event: unknown) => void): void {
		let callbacks = this.listeners.get(type);
		if (!callbacks) {
			callbacks = new Set();
			this.listeners.set(type, callbacks);
		}
		callbacks.add(callback);
	}

	removeEventListener(type: string, callback: (event: unknown) => void): void {
		this.listeners.get(type)?.delete(callback);
	}

	send(data: string): void {
		this.sent.push(data);
	}

	open(): void {
		this.readyState = FakeWebSocket.OPEN;
		this.emit("open", {});
	}

	receive(data: string): void {
		this.emit("message", { data });
	}

	close(): void {
		this.readyState = 3;
		this.emit("close", { code: 1000 });
	}

	private emit(type: string, event: unknown): void {
		for (const callback of this.listeners.get(type) ?? []) callback(event);
	}
}

function eventFrame(seq: number, id: string): string {
	return JSON.stringify({
		version: 1,
		type: "notification:created",
		seq,
		timestamp: "2023-11-14T22:13:20.000Z",
		data: { id },
	});
}

function searchParams(socket: FakeWebSocket): URLSearchParams {
	return new URL(socket.url).searchParams;
}

const originalWebSocket = globalThis.WebSocket;
const originalWindow = globalThis.window;

beforeEach(() => {
	FakeWebSocket.instances = [];
	globalThis.WebSocket = FakeWebSocket as unknown as typeof WebSocket;
	globalThis.window = {
		location: { origin: "http://localhost:3030", hostname: "localhost", protocol: "http:" },
	} as unknown as Window & typeof globalThis;
	setRealtimeConnectionAllowed(true);
});

afterEach(() => {
	setRealtimeConnectionAllowed(false);
	globalThis.WebSocket = originalWebSocket;
	globalThis.window = originalWindow;
});

describe("realtime reconnect resync", () => {
	test("reconnects with the last seen sequence and advances it from the completion marker", () => {
		realtimeConnection.setProfileId("profile-1");
		realtimeConnection.connect();

		const first = FakeWebSocket.instances[0] as FakeWebSocket;
		expect(searchParams(first).get("scope")).toBe("profile:profile-1");
		expect(searchParams(first).get("compact")).toBe("1");
		expect(searchParams(first).has("since")).toBe(false);
		first.open();

		const received: unknown[] = [];
		realtimeConnection.subscribe("notification:created", (data) => received.push(data));
		first.receive(eventFrame(7, "before-reconnect"));
		first.close();

		realtimeConnection.connect();
		const second = FakeWebSocket.instances[1] as FakeWebSocket;
		expect(searchParams(second).get("since")).toBe("7");
		expect(searchParams(second).get("scope")).toBe("profile:profile-1");
		expect(searchParams(second).get("compact")).toBe("1");
		second.open();

		second.receive(eventFrame(8, "replayed"));
		second.receive(JSON.stringify({ type: "resync.complete", version: 1, seq: 11 }));
		second.receive(eventFrame(12, "live"));
		second.close();

		realtimeConnection.connect();
		const third = FakeWebSocket.instances[2] as FakeWebSocket;
		expect(searchParams(third).get("since")).toBe("12");
		expect(received).toEqual([{ id: "before-reconnect" }, { id: "replayed" }, { id: "live" }]);
	});

	test("reports a gap reset without treating the marker as an event", () => {
		const scopes: string[] = [];
		const unsubscribe = onResyncReset((scope) => scopes.push(scope));
		realtimeConnection.setProfileId("profile-1");
		realtimeConnection.connect();

		const socket = FakeWebSocket.instances[0] as FakeWebSocket;
		socket.open();
		const received: unknown[] = [];
		realtimeConnection.subscribe("notification:created", (data) => received.push(data));
		socket.receive(JSON.stringify({ type: "resync.reset", version: 1, seq: 20, reason: "gap" }));

		expect(scopes).toEqual(["profile:profile-1"]);
		expect(getResyncState()).toBe("reset");
		expect(received).toEqual([]);

		socket.close();
		realtimeConnection.connect();
		const next = FakeWebSocket.instances[1] as FakeWebSocket;
		expect(searchParams(next).get("since")).toBe("20");

		unsubscribe();
	});
});
