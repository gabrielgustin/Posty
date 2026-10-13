-- Aviso del linter de seguridad: la función del trigger debe tener el search_path fijo.
alter function privado.proteger_cuenta() set search_path = '';
