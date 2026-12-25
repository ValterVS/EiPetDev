import { X509Certificate } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const pem = readFileSync(process.argv[2], "utf8").trim();
if (!/^-----BEGIN CERTIFICATE-----\r?\n[A-Za-z0-9+/=\r\n]+-----END CERTIFICATE-----$/.test(pem)) {
  throw new Error("Forneça somente o certificado PEM público da CA");
}
if (!new X509Certificate(pem).ca) throw new Error("O certificado precisa ser de uma CA");
writeFileSync(
  new URL("../firmware/device/include/physical_ca.local.hpp", import.meta.url),
  `#pragma once\ninline constexpr char physicalCa[] = R"PEM(${pem}\n)PEM";\n`,
);
