import { clipboardHistoryModule } from "@/modules/builtin/clipboard-history";
import { fileSearchModule } from "@/modules/builtin/file-search";
import { launcherModule } from "@/modules/builtin/launcher";
import { portManagerModule } from "@/modules/builtin/port-manager";
import { quickNotesModule } from "@/modules/builtin/quick-notes";
import { scratchpadModule } from "@/modules/builtin/scratchpad";
import { sessionSnapshotModule } from "@/modules/builtin/session-snapshot";
import { snippetVaultModule } from "@/modules/builtin/snippet-vault";
import { systemInfoModule } from "@/modules/builtin/system-snapshot";
import { textToolsModule } from "@/modules/builtin/text-tools";
import { moduleRegistry } from "@/modules/registry";

let registered = false;

export function registerBuiltInModules(): void {
  if (registered) return;
  moduleRegistry.register(launcherModule);
  moduleRegistry.register(quickNotesModule);
  moduleRegistry.register(clipboardHistoryModule);
  moduleRegistry.register(portManagerModule);
  moduleRegistry.register(snippetVaultModule);
  moduleRegistry.register(fileSearchModule);
  moduleRegistry.register(sessionSnapshotModule);
  moduleRegistry.register(scratchpadModule);
  moduleRegistry.register(textToolsModule);
  moduleRegistry.register(systemInfoModule);
  registered = true;
}
