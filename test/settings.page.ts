// The whole of it in a real browser on a real server: an owner adds this page's domain in Settings, turns routing on, a
// bare visit opens that domain's app with one Back leaving it, and turning routing off brings the Start app back.
import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context, DefaultApp, until } from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { HomeApp } from "@earendil-works/pi-roam/v1/home";
import { OneThing } from "@earendil-works/pi-roam/v1/server";
import {
	BROWSER_SKIP,
	DESKTOP,
	openPage,
	owner,
	PHONE,
	person,
	thingsStore,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import { DomainsKind } from "../contract.ts";
import { DoorApp } from "../plugin.ts";
import { PLUGIN } from "./staged.ts";

const at = (app: string) => `new URL(location.href).searchParams.get("app") === ${JSON.stringify(app)}`;
const there = (selector: string) => `document.querySelector(${JSON.stringify(selector)}) !== null`;

for (const [width, viewport] of [
	["desktop", DESKTOP],
	["phone", PHONE],
] as const) {
	it(`adds a domain, routes it, and puts the Start app back (${width})`, { skip: BROWSER_SKIP }, async () => {
		const page = await openPage({ plugins: [PLUGIN], as: owner, viewport }, context);
		try {
			const { browser, server } = page;
			const host = `127.0.0.1:${server.port}`;
			const { pi } = await thingsStore(server.host, context);
			const one = await server.host.get(OneThing, { kind: DomainsKind.name }, context);
			const thing = await until(one.thing, (made) => made !== "", within("the domains", context));
			one.release();
			const settings = `/w/${pi}/t/${thing}/settings`;
			const start = () =>
				server.host.root(async (ctx) => (await ctx.get(DefaultApp, {})).app.value, context, { principal: page.as });

			await page.open(settings);
			await browser.settled("input[data-domain-new], [data-domain-new] input");
			await browser.click("input[data-domain-new], [data-domain-new] input");
			await browser.type("input[data-domain-new], [data-domain-new] input", host);
			await browser.click("[data-domain-new-app]");
			await browser.settled(`[data-pick-option="${CodingApp}"]`);
			await browser.click(`[data-pick-option="${CodingApp}"]`);
			await browser.wait('document.querySelector("[data-domain-add]")?.disabled === false');
			await browser.click("[data-domain-add]");
			await browser.wait(there(`[data-domain="${host}"]`));

			assert.equal(await start(), HomeApp);
			await browser.click("[data-domain-routing]");
			await browser.wait(there('[data-domain-routing="on"]'));
			assert.equal(await start(), DoorApp);

			await page.open("/");
			await browser.wait(at(CodingApp));
			const { index, urls } = await browser.history();
			assert.ok(!urls.some((url) => url.includes(DoorApp)), "the door is on no history entry");
			assert.ok(urls[index - 1]?.endsWith(settings), "one Back leaves the domain's app");
			await page.open(`/?app=${HomeApp}`);
			await browser.wait(at(HomeApp));

			await page.open(settings);
			await browser.settled('[data-domain-routing="on"]');
			await browser.click("[data-domain-routing]");
			await browser.wait(there('[data-domain-routing="off"]'));
			assert.equal(await start(), HomeApp);
			await browser.leave();
			assert.deepEqual(browser.errors, []);
			assert.deepEqual(server.errors, []);
		} finally {
			await page.close(context);
		}
	});
}

for (const role of ["viewer", "admin"] as const) {
	it(
		`shows ${role === "viewer" ? "a Viewer the list and no control" : "an Admin the list's controls, not the switch"}`,
		{
			skip: BROWSER_SKIP,
		},
		async () => {
			const page = await openPage(
				{
					plugins: [PLUGIN],
					as: async (server, ctx) =>
						person(server, { name: "Pat", in: [(await thingsStore(server.host, ctx)).pi], role }, ctx),
					viewport: DESKTOP,
				},
				context,
			);
			try {
				const { browser, server } = page;
				const { pi } = await thingsStore(server.host, context);
				const one = await server.host.get(OneThing, { kind: DomainsKind.name }, context);
				const thing = await until(one.thing, (made) => made !== "", within("the domains", context));
				one.release();
				await page.open(`/w/${pi}/t/${thing}/settings`);
				await browser.wait(there('[data-domain-routing="off"]'));
				assert.match(await browser.text("[data-custom-domains]"), /Only an owner can change this/);
				await browser.wait(`${there("[data-domain-add]")} === ${role === "admin"}`);
				// Read only: no pointer reaches it, so the click is sent to it.
				await browser.evaluate('document.querySelector("[data-domain-routing]").click()');
				await browser.wait(there('[data-domain-routing="off"]'));
				const admin = await owner(server, context);
				const start = await server.host.root(async (ctx) => (await ctx.get(DefaultApp, {})).app.value, context, {
					principal: admin,
				});
				assert.equal(start, HomeApp);
				await browser.leave();
				assert.deepEqual(browser.errors, []);
			} finally {
				await page.close(context);
			}
		},
	);
}
