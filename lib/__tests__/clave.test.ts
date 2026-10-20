import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = {
  getSession: vi.fn(),
  signInWithPassword: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
};
vi.mock("@/lib/supabase/cliente", () => ({ supabase: () => ({ auth }) }));

import { cambiarClaveConActual, validarClaveNueva } from "@/lib/clave";

beforeEach(() => {
  Object.values(auth).forEach((f) => f.mockReset());
  auth.getSession.mockResolvedValue({ data: { session: { user: { email: "a@b.com" } } } });
  auth.signInWithPassword.mockResolvedValue({ error: null });
  auth.updateUser.mockResolvedValue({ error: null });
  auth.signOut.mockResolvedValue({ error: null });
});

describe("validarClaveNueva", () => {
  it("valida largo y coincidencia", () => {
    expect(validarClaveNueva("corta", "corta")).toEqual({ ok: false, motivo: "corta" });
    expect(validarClaveNueva("12345678", "12345679")).toEqual({ ok: false, motivo: "no-coinciden" });
    expect(validarClaveNueva("12345678", "12345678")).toEqual({ ok: true });
  });
});

describe("cambiarClaveConActual", () => {
  it("ok: reautentica, cambia y cierra las otras sesiones", async () => {
    expect(await cambiarClaveConActual("vieja", "nueva-clave")).toBe("ok");
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: "a@b.com", password: "vieja" });
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "nueva-clave" });
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "others" });
  });
  it("actual incorrecta: no cambia nada", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: { status: 400, code: "invalid_credentials" } });
    expect(await cambiarClaveConActual("mala", "nueva-clave")).toBe("actual-incorrecta");
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
  it("misma, débil y demasiados", async () => {
    auth.updateUser.mockResolvedValue({ error: { code: "same_password" } });
    expect(await cambiarClaveConActual("a", "b")).toBe("misma");
    auth.updateUser.mockResolvedValue({ error: { code: "weak_password" } });
    expect(await cambiarClaveConActual("a", "b")).toBe("debil");
    auth.signInWithPassword.mockResolvedValue({ error: { status: 429 } });
    expect(await cambiarClaveConActual("a", "b")).toBe("demasiados");
  });
  it("error: sin sesión o falla inesperada; no falla si signOut falla", async () => {
    auth.getSession.mockResolvedValue({ data: { session: null } });
    expect(await cambiarClaveConActual("a", "b")).toBe("error");
    auth.getSession.mockResolvedValue({ data: { session: { user: { email: "a@b.com" } } } });
    auth.updateUser.mockResolvedValue({ error: { status: 500 } });
    expect(await cambiarClaveConActual("a", "b")).toBe("error");
    auth.updateUser.mockResolvedValue({ error: null });
    auth.signOut.mockRejectedValue(new Error("x"));
    expect(await cambiarClaveConActual("a", "b")).toBe("ok");
  });
});
