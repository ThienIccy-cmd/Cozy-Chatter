import { useCallback, useState } from "react";
import { members as initialMembers } from "../data/mock";

export function useMembers() {
  const [members, setMembers] = useState(initialMembers);
  const [bannedIds, setBannedIds] = useState([]);

  const changeRole = useCallback((id, role) => {
    setMembers((list) => list.map((m) => (m.id === id ? { ...m, role } : m)));
  }, []);

  const kick = useCallback((id) => {
    setMembers((list) => list.filter((m) => m.id !== id));
  }, []);

  const ban = useCallback((id) => {
    setMembers((list) => list.filter((m) => m.id !== id));
    setBannedIds((ids) => [...ids, id]);
  }, []);

  return { members, bannedIds, changeRole, kick, ban };
}