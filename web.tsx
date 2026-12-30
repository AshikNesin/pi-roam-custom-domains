// The page's part: the list's Settings, and the door. As the Start app the door is what a bare domain opens, and it goes
// straight on to that domain's app.
import { Text } from "@earendil-works/elanor-react";
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import {
	Apps,
	appView,
	homePath,
	PublicIcon,
	pageHold,
	redirect,
	thingPage,
	useHeld,
	useMessages,
	useRegistry,
} from "@earendil-works/pi-roam/v1/web";
import { useLayoutEffect } from "react";
import { DomainsKind, HostApp } from "./contract.ts";
import { doorTarget } from "./door.ts";
import { messages } from "./messages.ts";
import { DoorApp } from "./plugin.ts";
import { DomainsSettings, SETTINGS_READ } from "./settings.tsx";

export default defineFacet((_host, self) => {
	thingPage(self, DomainsKind, {
		title: messages.message("kindTitle"),
		icon: PublicIcon,
		views: [],
		configuration: true,
		settings: { component: DomainsSettings, read: SETTINGS_READ },
	});
	// Unlisted: only the switch in the Settings makes it the Start app. Its own chrome: no bar shows while it looks up.
	appView(self, {
		id: DoorApp,
		title: messages.message("door"),
		icon: PublicIcon,
		component: Door,
		listed: false,
		chrome: "app",
	});
	// Asked with the page's first requests, so the door seldom waits.
	pageHold(self, AnswerHold);
	self.contribute(Translations, messages.translations);
});

const ANSWER = ["app", "fallback"] as const;

/** What the server says of this page's domain. */
const useAnswer = () => useHeld(HostApp, { host: window.location.host.toLowerCase() }, ANSWER);

function AnswerHold() {
	useAnswer();
	return null;
}

function Door() {
	const hold = useAnswer();
	const apps = useRegistry(Apps);
	const { t } = useMessages(messages);
	const waiting = hold.kind === "loading" || apps === undefined;
	const target = waiting ? undefined : doorTarget(hold.kind === "ready" ? hold.held.data : undefined, apps);
	// Before the browser paints, and in place of this address, so Back never lands on the door.
	useLayoutEffect(() => {
		if (target !== undefined) redirect(homePath([], target));
	}, [target]);
	return waiting || target !== undefined ? null : <Text>{t("nothing")}</Text>;
}
