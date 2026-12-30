// The domains on a real server: who reads and changes the list, what one domain's answer gives and to whom, and what is
// refused.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import {
	BACKGROUND_CONTEXT as context,
	DefaultApp,
	type PiRoamPrincipal,
	until,
	type ViewId,
} from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { HomeApp } from "@earendil-works/pi-roam/v1/home";
import { OneThing } from "@earendil-works/pi-roam/v1/server";
import { owner, person, type TestServer, testServer, thingsStore, within } from "@earendil-works/pi-roam/v1/testing";
import { type DomainsId, DomainsKind, HostApp, PAIRS_MAX } from "../contract.ts";
import { DoorApp } from "../plugin.ts";
import { PLUGIN } from "./staged.ts";

let t: TestServer;
let where: { workspace: Awaited<ReturnType<typeof thingsStore>>["pi"]; thing: DomainsId };
let admin: PiRoamPrincipal;

beforeEach(async () => {
	t = await testServer({ plugins: [PLUGIN] }, context);
	admin = await owner(t, context);
	const one = await t.host.get(OneThing, { kind: DomainsKind.name }, context);
	const thing = await until(one.thing, (made) => made !== "", within("the domains", context));
	one.release();
	where = { workspace: (await thingsStore(t.host, context)).pi, thing: thing as unknown as DomainsId };
});
afterEach(() => t.close(context));

const as = <T>(who: PiRoamPrincipal, fn: Parameters<typeof t.host.root<T>>[0]) =>
	t.host.root(fn, context, { principal: who });
const change = (
	who: PiRoamPrincipal,
	method: "pair" | "unpair" | "setFallback",
	args: Record<string, string>,
): Promise<unknown> =>
	as(who, async (ctx) => {
		const held = await ctx.get(DomainsKind.contract, where);
		const call = held[method] as ((args: unknown, ctx: unknown) => Promise<unknown>) | undefined;
		if (call === undefined) throw new Error("not given");
		return call(args, ctx);
	});
const answer = (who: PiRoamPrincipal, host: string) =>
	as(who, async (ctx) => {
		const held = await ctx.get(HostApp, { host });
		return { app: held.app.value, fallback: held.fallback.value };
	});
const pairs = () => as(admin, async (ctx) => (await ctx.get(DomainsKind.contract, where)).pairs?.value);

it("pairs, changes and unpairs a domain; the answer follows, for a guest with no role too", async () => {
	const guest = await person(t, { name: "Guest" }, context);
	assert.deepEqual(await answer(guest, "a.example"), { app: null, fallback: HomeApp });
	await change(admin, "pair", { host: "a.example", app: CodingApp });
	await change(admin, "pair", { host: "b.example", app: HomeApp });
	assert.equal((await answer(guest, "a.example")).app, CodingApp);
	await change(admin, "pair", { host: "a.example", app: "acme.board.app" });
	assert.deepEqual(await pairs(), [
		{ host: "a.example", app: "acme.board.app" },
		{ host: "b.example", app: HomeApp },
	]);
	await change(admin, "unpair", { host: "a.example" });
	await change(admin, "setFallback", { app: CodingApp });
	assert.deepEqual(await answer(guest, "a.example"), { app: null, fallback: CodingApp });
});

it("shows the list to a Viewer, who can't change it, and not to a guest", async () => {
	const viewer = await person(t, { name: "Vera", in: [where.workspace], role: "viewer" }, context);
	const editor = await person(t, { name: "Ed", in: [where.workspace], role: "editor" }, context);
	const guest = await person(t, { name: "Guest" }, context);
	assert.deepEqual(await as(viewer, async (ctx) => (await ctx.get(DomainsKind.contract, where)).pairs?.value), []);
	for (const who of [viewer, editor, guest])
		await assert.rejects(change(who, "pair", { host: "a.example", app: CodingApp }));
	await assert.rejects(as(guest, async (ctx) => ctx.get(DomainsKind.contract, where)));
	assert.deepEqual(await pairs(), []);
});

it("lets only an owner make the door the Start app", async () => {
	const boss = await person(t, { name: "Ada", in: [where.workspace], role: "admin" }, context);
	const canSet = (who: PiRoamPrincipal) =>
		as(who, async (ctx) => (await ctx.get(DefaultApp, {})).setApp !== undefined);
	assert.equal(await canSet(boss), false);
	assert.equal(await canSet(admin), true);
});

it("refuses a name no browser sends, the door itself, and a domain too many", async () => {
	await assert.rejects(change(admin, "pair", { host: "a.example:443", app: CodingApp }));
	await assert.rejects(change(admin, "pair", { host: "a.example", app: DoorApp }));
	await assert.rejects(change(admin, "setFallback", { app: DoorApp as ViewId }));
	assert.deepEqual(await pairs(), []);
	for (let at = 0; at < PAIRS_MAX; at++) await change(admin, "pair", { host: `h${at}.example`, app: CodingApp });
	await assert.rejects(change(admin, "pair", { host: "more.example", app: CodingApp }));
	await change(admin, "pair", { host: "h0.example", app: HomeApp });
	assert.equal((await pairs())?.length, PAIRS_MAX);
});
