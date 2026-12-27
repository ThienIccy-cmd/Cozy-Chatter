import { useEffect, useState } from "react";
import { requireSupabase } from "../../lib/supabase";

export default function RoleMembers({ roleId, members, roleSaved }) {
  const [serverId, setServerId] = useState(null);
  const [holders, setHolders] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    setServerId(null);
    setHolders([]);
    setError("");
    if (!roleSaved) return () => { current = false; };
    const supabase = requireSupabase();
    Promise.all([
      supabase.from("roles").select("server_id").eq("id", roleId).maybeSingle(),
      supabase.from("server_member_roles").select("user_id").eq("role_id", roleId),
    ]).then(([role, rows]) => {
      if (!current) return;
      setServerId(role.data?.server_id ?? null);
      setHolders((rows.data ?? []).map((row) => row.user_id));
    });
    return () => { current = false; };
  }, [roleId, roleSaved]);

  const toggle = async (userId, on) => {
    const table = requireSupabase().from("server_member_roles");
    const row = { server_id: serverId, user_id: userId, role_id: roleId };
    const { error: saveError } = on ? await table.insert(row) : await table.delete().match(row);
    if (saveError) return setError(saveError.message);
    setError("");
    setHolders((list) => (on ? [...list, userId] : list.filter((id) => id !== userId)));
  };

  if (!serverId) return <p className="ui-hint">Lưu vai trò trước, rồi gán thành viên.</p>;
  return (
    <fieldset style={{ border: 0, margin: "16px 0 0", padding: 0 }}>
      <legend className="ui-label">Thành viên có vai trò này</legend>
      {members.map((member) => (
        <label key={member.id} style={{ display: "flex", gap: 8, padding: "4px 0" }}>
          <input type="checkbox" checked={holders.includes(member.id)} onChange={(event) => toggle(member.id, event.target.checked)} />
          {member.name}
        </label>
      ))}
      {error && <p className="ui-error" role="alert">{error}</p>}
    </fieldset>
  );
}
