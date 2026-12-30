// The Settings part: the switch that makes the door the Start app (an owner's), a row per domain with the app it opens,
// a form adding one (to Public address first, which alone lets a domain in), and the fallback app. A reader sees it all
// and changes nothing.
import { Button, Dropdown, IconButton, Stack } from "@earendil-works/elanor-react";
import { DefaultApp, hostNameOf, idOf, type ViewId, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { HomeApp } from "@earendil-works/pi-roam/v1/home";
import { PublicAddressKind } from "@earendil-works/pi-roam/v1/public-address";
import {
	Apps,
	CloseIcon,
	ConfirmPopover,
	ErrorLine,
	InputRow,
	PickRow,
	PublicIcon,
	RowHeading,
	RowList,
	RowNote,
	SwitchRow,
	type ThingSettingsProps,
	useAction,
	useHeld,
	useMessages,
	useMessageText,
	useRegistry,
	useThing,
	useThings,
	ValueRow,
} from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import type { DomainsKind } from "./contract.ts";
import { messages } from "./messages.ts";
import { DoorApp } from "./plugin.ts";

/** What the part reads: its registration's `read`. */
export const SETTINGS_READ = ["pairs", "fallback"] as const;

const APP = ["app"] as const;
const HOSTS = ["hosts", "others"] as const;

type Props = ThingSettingsProps<typeof DomainsKind, typeof SETTINGS_READ>;
type Option = { readonly value: ViewId; readonly label: string };

export function DomainsSettings({ held, readOnly, workspace }: Props) {
	const { pairs, fallback } = held.data;
	const edit = readOnly ? undefined : held.can.edit;
	const action = useAction(held);
	const { t } = useMessages(messages);
	const { options, labelOf, installed } = useApps();
	const address = usePublicAddress(workspace);
	const here = window.location.host.toLowerCase();
	/** `options`, with `app` among them even where it isn't offered, so its row says what it is. */
	const withApp = (app: ViewId): readonly Option[] =>
		options.some(({ value }) => value === app) ? options : [...options, { value: app, label: labelOf(app) }];

	return (
		<Stack align="stretch" gap="small" data-custom-domains="">
			<RowNote>{t("help")}</RowNote>
			<Routing
				readOnly={readOnly}
				before={installed(fallback) ? fallback : HomeApp}
				beforeLabel={labelOf(installed(fallback) ? fallback : HomeApp)}
				edit={edit}
			/>
			<RowHeading>{t("domains")}</RowHeading>
			{pairs.length === 0 ? <RowNote>{t("none")}</RowNote> : null}
			<RowList>
				{pairs.map(({ host, app }) => {
					const refused = address.ready && !address.allowed.has(host);
					const missing = !installed(app);
					return (
						<ValueRow
							key={host}
							data={{ "data-domain": host }}
							Icon={PublicIcon}
							label={host}
							description={
								refused ? t("refused") : missing ? t("missingLine", app) : host === here ? t("here") : undefined
							}
							{...(edit === undefined
								? { value: withApp(app).find(({ value }) => value === app)?.label }
								: {
										control: (
											<Stack direction="row" gap="xxSmall" align="center">
												{refused && address.allow ? (
													<Button
														hierarchy="secondary"
														data-domain-allow={host}
														onClick={() => action.run(async (ctx) => address.allow?.(host, ctx))}
													>
														{t("allow")}
													</Button>
												) : null}
												<AppChoice
													label={t("opens", host)}
													options={withApp(app)}
													value={app}
													onPick={(next) => void action.run((ctx) => edit.pair({ host, app: next }, ctx))}
												/>
												<ConfirmPopover
													data={{ "data-domain-remove": host }}
													trigger={
														<IconButton aria-label={t("remove", host)} semantic="negative">
															<CloseIcon />
														</IconButton>
													}
													title={t("removeTitle", host)}
													text={t("removeText")}
													act={t("removeAct")}
													onConfirm={async (ctx) => {
														await edit.unpair({ host }, ctx);
													}}
												/>
											</Stack>
										),
									})}
						/>
					);
				})}
				<PickRow<ViewId>
					data={{ "data-domain-fallback": "" }}
					label={t("fallback")}
					options={withApp(fallback)}
					value={fallback}
					{...(edit === undefined
						? {}
						: { onPick: (app: ViewId) => void action.run((ctx) => edit.setFallback({ app }, ctx)) })}
				/>
			</RowList>
			<ErrorLine text={action.error} />
			{edit === undefined ? null : (
				<AddDomain
					options={options}
					taken={pairs.map(({ host }) => host)}
					{...(address.allow === undefined ? {} : { allow: address.allow })}
					edit={edit}
				/>
			)}
		</Stack>
	);
}

/** The apps a domain may open: every listed one but the door. */
function useApps() {
	const apps = useRegistry(Apps);
	const text = useMessageText();
	const { t } = useMessages(messages);
	const options: readonly Option[] = [...(apps?.byId.values() ?? [])]
		.filter(({ value }) => value.listed && value.id !== DoorApp)
		.map(({ value }) => ({ value: value.id, label: text(value.title) }));
	return {
		options,
		/** Whether a plugin registers `app` (while the apps load: taken as there). */
		installed: (app: ViewId) => apps === undefined || apps.byId.has(app),
		labelOf: (app: ViewId) => {
			const there = apps?.byId.get(app)?.value;
			return there === undefined ? t("missing") : text(there.title);
		},
	};
}

/** Pi's public address: the names it lets in, and adding one where the reader may. */
function usePublicAddress(pi: WorkspaceId) {
	const listed = useThings(pi, { kind: PublicAddressKind });
	const thing =
		listed.kind === "ready"
			? listed.rows.map((row) => idOf(PublicAddressKind, row)).find((id) => id !== undefined)
			: undefined;
	const hold = useThing(PublicAddressKind, pi, thing, HOSTS);
	if (hold.kind !== "ready") return { ready: false, allowed: new Set<string>(), allow: undefined } as const;
	const { hosts, others } = hold.held.data;
	const edit = hold.held.can.edit;
	return {
		ready: true,
		allowed: new Set([...hosts, ...others]),
		allow:
			edit === undefined
				? undefined
				: async (host: string, ctx: Parameters<typeof edit.change>[1]) => {
						await edit.change({ add: [host] }, ctx);
					},
	} as const;
}

type Edit = NonNullable<Props["held"]["can"]["edit"]>;
type Allow = NonNullable<ReturnType<typeof usePublicAddress>["allow"]>;

/** The switch: on, the door is the Start app; off, what was before it is again. Pi lets only an owner turn it. */
function Routing({
	readOnly,
	before,
	beforeLabel,
	edit,
}: {
	readonly readOnly: boolean;
	/** The app that is the Start app again once it is off. */
	readonly before: ViewId;
	readonly beforeLabel: string;
	readonly edit: Edit | undefined;
}) {
	const hold = useHeld(DefaultApp, {}, APP);
	const action = useAction();
	const { t } = useMessages(messages);
	if (hold.kind === "failed") return <ErrorLine text={hold.error} />;
	if (hold.kind !== "ready") return null;
	const start = hold.held.data.app;
	const set = readOnly || edit === undefined ? undefined : hold.held.can.set;
	const on = start === DoorApp;
	const turn = (next: boolean) =>
		action.run(async (ctx) => {
			if (set === undefined || edit === undefined || next === on) return;
			// The app before it is kept first: a switch cut short between the two leaves the Start app as it was.
			if (next) await edit.setFallback({ app: start ?? HomeApp }, ctx);
			await set.setApp({ app: next ? DoorApp : before }, ctx);
		});
	return (
		<>
			<RowList>
				<SwitchRow
					data={{ "data-domain-routing": on ? "on" : "off" }}
					label={t("routing")}
					description={`${on ? t("routingOn", beforeLabel) : t("routingOff")}${set === undefined ? ` ${t("ownersOnly")}` : ""}`}
					checked={on}
					disabled={action.pending}
					{...(set === undefined ? {} : { onChange: (next: boolean) => void turn(next) })}
				/>
			</RowList>
			<ErrorLine text={action.error} />
		</>
	);
}

/** The app a row's domain opens. */
function AppChoice({
	label,
	options,
	value,
	onPick,
}: {
	readonly label: string;
	readonly options: readonly Option[];
	readonly value: ViewId;
	readonly onPick: (app: ViewId) => void;
}) {
	return (
		<Dropdown.Root<ViewId>
			items={options}
			value={value}
			onValueChange={(next) => {
				if (next !== null && next !== value) onPick(next);
			}}
		>
			<Dropdown.Trigger aria-label={label} variant="ghost">
				<Dropdown.Value />
				<Dropdown.Icon />
			</Dropdown.Trigger>
			<Dropdown.Portal>
				<Dropdown.Positioner align="end">
					<Dropdown.Popup>
						<Dropdown.List>
							{options.map((item) => (
								<Dropdown.Item data-pick-option={item.value} key={item.value} value={item.value}>
									<Dropdown.ItemText>{item.label}</Dropdown.ItemText>
									<Dropdown.ItemIndicator />
								</Dropdown.Item>
							))}
						</Dropdown.List>
					</Dropdown.Popup>
				</Dropdown.Positioner>
			</Dropdown.Portal>
		</Dropdown.Root>
	);
}

/** A new domain and its app. */
function AddDomain({
	options,
	taken,
	allow,
	edit,
}: {
	readonly options: readonly Option[];
	readonly taken: readonly string[];
	readonly allow?: Allow;
	readonly edit: Edit;
}) {
	const { t } = useMessages(messages);
	const action = useAction();
	const [draft, setDraft] = useState("");
	const [app, setApp] = useState<ViewId>();
	const [problem, setProblem] = useState<string>();
	const add = async () => {
		if (action.pending || draft.trim() === "" || app === undefined) return;
		const host = hostNameOf(draft);
		if (host === undefined) return setProblem(t("notHost"));
		if (taken.includes(host)) return setProblem(t("already"));
		if (allow === undefined) return setProblem(t("noAddress"));
		setProblem(undefined);
		const added = await action.run(async (ctx) => {
			// Public address first: a domain Pi refuses would look saved here and never open.
			await allow(host, ctx);
			await edit.pair({ host, app }, ctx);
		});
		if (added.kind !== "done") return;
		setDraft((typed) => (typed === draft ? "" : typed));
		setApp(undefined);
	};
	return (
		<>
			<RowHeading>{t("addTitle")}</RowHeading>
			<RowList>
				<InputRow
					data={{ "data-domain-new": "" }}
					label={t("domain")}
					placeholder="board.example.com"
					value={draft}
					onChange={(value) => {
						setDraft(value);
						setProblem(undefined);
					}}
					onSubmit={() => void add()}
				/>
				<PickRow<string>
					data={{ "data-domain-new-app": "" }}
					label={t("app")}
					options={options}
					value={app ?? ""}
					placeholder={t("chooseApp")}
					onPick={(next) => setApp(options.find(({ value }) => value === next)?.value)}
				/>
			</RowList>
			<Stack direction="row">
				<Button
					data-domain-add=""
					hierarchy="secondary"
					disabled={draft.trim() === "" || app === undefined}
					pending={action.pending}
					onClick={() => void add()}
				>
					{t("add")}
				</Button>
			</Stack>
			<ErrorLine text={problem ?? action.error} />
			<RowNote>{t("addLine")}</RowNote>
		</>
	);
}
