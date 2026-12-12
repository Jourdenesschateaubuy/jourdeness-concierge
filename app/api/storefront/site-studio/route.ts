import { NextRequest, NextResponse } from "next/server";
import { hasValidAdminSession } from "../../../../lib/admin-auth";
import { listDatabaseProducts } from "../../../../lib/product-repository";
import { listBundleOffers } from "../../../../lib/bundle-offer-repository";
import { publicRankingConfig } from "../../../../lib/site-studio-public-ranking";

import {
  getSiteStudioConfig,
  getSiteStudioDraftConfig,
} from "../../../../lib/site-studio-repository";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(
  request: NextRequest
) {
  try {
    const mode =
      request.nextUrl.searchParams.get(
        "mode"
      );

    // G7.4B: Draft configuration requires admin authentication.
    if (mode === "draft" && !(await hasValidAdminSession())) {
      return NextResponse.json(
        { error: "Unauthorized" },
        {
          status: 401,
          headers: { "Cache-Control": "no-store" },
        }
      );
    }

    const config =
      mode === "draft"
        ? await getSiteStudioDraftConfig()
        : await getSiteStudioConfig();

    const [products, offers] = await Promise.all([
      listDatabaseProducts({ includeInactive: true }),
      listBundleOffers(),
    ]);

    return NextResponse.json(
      {
        config: publicRankingConfig(config, products, offers),
        mode:
          mode === "draft"
            ? "draft"
            : "published",
      },
      {
        headers: {
          "Cache-Control":
            "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (error) {
    console.error(
      "[Jourdeness] site studio API failed",
      error
    );

    return NextResponse.json(
      {
        error:
          "首頁設定載入失敗",
      },
      {
        status: 500,
        headers: {
          "Cache-Control":
            "no-store",
        },
      }
    );
  }
}
