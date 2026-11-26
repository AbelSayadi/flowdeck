import { scratchpadModule } from "@/modules/builtin/scratchpad";
import { systemInfoModule } from "@/modules/builtin/system-snapshot";
import { textToolsModule } from "@/modules/builtin/text-tools";
import { moduleRegistry } from "@/modules/registry";

let registered = false;

export function registerBuiltInModules(): void {
  if (registered) return;
  moduleRegistry.register(scratchpadModule);
  moduleRegistry.register(textToolsModule);
  moduleRegistry.register(systemInfoModule);
  registered = true;
}
