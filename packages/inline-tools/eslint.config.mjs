import { defineConfig } from "../../.datamitsu/eslint.config.mjs";
import packageJSON from "./package.json" with { type: "json" };

export default await defineConfig(
  /**
   * @type {import("../../packages/datamitsu-config/dist/type-fest").PackageJson}
   */ (packageJSON),
);
