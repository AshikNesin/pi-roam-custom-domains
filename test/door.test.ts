import assert from "node:assert/strict";
import { it } from "node:test";
import type { ViewId } from "@earendil-works/pi-roam/v1";
import { HomeApp } from "@earendil-works/pi-roam/v1/home";
import type { RegisteredApps } from "@earendil-works/pi-roam/v1/web";
import { doorTarget } from "../door.ts";
import { DoorApp } from "../plugin.ts";

const BOARD = "acme.board.app" as ViewId;
const NOTES = "acme.notes.app" as ViewId;

/** The registry with only `ids` in it: the choice reads nothing of an app but its id. */
const apps = (...ids: ViewId[]) =>
	({
		byId: new Map(ids.map((id) => [id, { value: { id } }])),
		first: ids.filter((id) => id !== DoorApp).map((id) => ({ id }))[0],
	}) as unknown as RegisteredApps;
const ALL = apps(BOARD, DoorApp, HomeApp, NOTES);

it("opens the domain's own app", () => {
	assert.equal(doorTarget({ app: BOARD, fallback: NOTES }, ALL), BOARD);
});

it("opens the fallback for a domain with no app, or one that isn't there", () => {
	assert.equal(doorTarget({ app: null, fallback: NOTES }, ALL), NOTES);
	assert.equal(doorTarget({ app: BOARD, fallback: NOTES }, apps(HomeApp, NOTES)), NOTES);
});

it("opens Home when the fallback is gone too, or the server gave no answer", () => {
	assert.equal(doorTarget({ app: BOARD, fallback: NOTES }, apps(DoorApp, HomeApp)), HomeApp);
	assert.equal(doorTarget(undefined, ALL), HomeApp);
});

it("never picks the door, and takes any app before none", () => {
	assert.equal(doorTarget({ app: DoorApp, fallback: DoorApp }, ALL), HomeApp);
	assert.equal(doorTarget(undefined, apps(DoorApp, BOARD)), BOARD);
	assert.equal(doorTarget(undefined, apps(DoorApp)), undefined);
});
