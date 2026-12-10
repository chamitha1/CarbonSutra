import { describe, expect, it } from "vitest";
import { fixtureReport } from "@/lib/fixtures";
import { reportTools } from "./tools";

describe("reportTools", () => {
  const tools = reportTools(fixtureReport);

  it("getTotals returns the stored totals and the period", async () => {
    expect(await tools.getTotals()).toEqual({ ...fixtureReport.totals, period: fixtureReport.period });
  });

  it("getSiteBreakdown and getMethodology return what the report builder produced", async () => {
    expect(await tools.getSiteBreakdown()).toEqual(fixtureReport.bySite);
    expect(await tools.getMethodology()).toEqual({ methodology: fixtureReport.methodology });
  });

  it("listFactorSources carries every citation field and nothing else", async () => {
    const sources = await tools.listFactorSources();
    expect(sources).toHaveLength(fixtureReport.factorsUsed.length);
    for (const s of sources) {
      expect(s.sourceUrl).toBeTruthy();
      expect(s.sourceLocator).toBeTruthy();
      expect(Object.keys(s).sort()).toEqual(
        ["gwpSet", "id", "sourceLocator", "sourceTitle", "sourceUrl", "unit", "value", "version", "year"].sort(),
      );
    }
  });

  it("listMissingData returns the report's data gaps", async () => {
    expect(await tools.listMissingData()).toEqual({ missing: fixtureReport.missingData });
  });
});
