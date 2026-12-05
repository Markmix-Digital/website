import { SettingsEditor } from './SettingsEditor';
import * as schemas from './schemas';
import type { Field } from './fields';
import type { SettingsKey } from '../../content/defaults';

/** Lazy-loaded wrapper: picks the form by name so the forms aren't in the main dashboard download. */
export function SettingsSection({ settingsKey, schemaName, intro, viewHref }: { settingsKey: string; schemaName: string; intro?: string; viewHref?: string }) {
  const schema = (schemas as Record<string, Field[]>)[schemaName];
  return <SettingsEditor key={settingsKey} settingsKey={settingsKey as SettingsKey} schema={schema} intro={intro} viewHref={viewHref} />;
}
