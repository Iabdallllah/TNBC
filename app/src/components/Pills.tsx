import { Icon } from "./Icons";

export function RolePill({ role }: { role: string }) {
  return (
    <span className="context-pill">
      <Icon name="seal" />
      {role}
    </span>
  );
}

export function SubtypePill({ subtype }: { subtype: string }) {
  return (
    <span className="context-pill">
      <Icon name="split" />
      {subtype}
    </span>
  );
}
