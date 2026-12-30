// The maker of the plugin's names, and the one app it registers. Imports nothing of the plugin's.
import { plugin } from "@earendil-works/pi-roam/v1";

export const domainsPlugin = plugin("io.nesin.custom-domains");

/** The app that sends each domain to its own app. Make it this Pi's Start app to switch routing on. */
export const DoorApp = domainsPlugin.app("door");
