import { expect, it } from "vitest";
it("los tests corren en zona horaria de Chile", () => {
  expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe("America/Santiago");
});
