// Which app a domain opens. Pure, so every rule is one test.
import type { ViewId } from "@earendil-works/pi-roam/v1";
import { HomeApp } from "@earendil-works/pi-roam/v1/home";
import type { RegisteredApps } from "@earendil-works/pi-roam/v1/web";
import { DoorApp } from "./plugin.ts";

/** What the server says of the page's domain. */
export type Answer = { readonly app: ViewId | null; readonly fallback: ViewId };

/**
 * The app the page goes to: the domain's own, else the fallback, else Home, else the first listed app. One no plugin
 * registers is passed over, and so is the door itself, which would send the page round in a circle. `answer` is
 * `undefined` when the server gave none. `undefined`: there is no app at all.
 */
export function doorTarget(answer: Answer | undefined, apps: RegisteredApps): ViewId | undefined {
	for (const id of [answer?.app, answer?.fallback, HomeApp, apps.first?.id]) {
		if (id && id !== DoorApp && apps.byId.has(id)) return id;
	}
	return undefined;
}
