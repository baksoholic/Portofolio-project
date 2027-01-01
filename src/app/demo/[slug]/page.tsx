import { notFound } from "next/navigation";
import { getSiteSettings } from "@/lib/queries";
import { HrmsDemo } from "@/components/demo/demos/hrms-demo";
import { ConnectDemo } from "@/components/demo/demos/connect-demo";
import { LmsDemo } from "@/components/demo/demos/lms-demo";
import { CateringDemo } from "@/components/demo/demos/catering-demo";
import { MiniErpDemo } from "@/components/demo/demos/mini-erp-demo";
import { ApprovalDemo } from "@/components/demo/demos/approval-demo";
import { QuranDemo } from "@/components/demo/demos/quran-demo";

export const dynamic = "force-dynamic";

export default async function DemoPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const settings = await getSiteSettings();

  switch (slug) {
    case "hrms":
      return <HrmsDemo brandName={settings.brandName} />;
    case "connect":
      return <ConnectDemo brandName={settings.brandName} />;
    case "lms":
      return <LmsDemo brandName={settings.brandName} />;
    case "catering":
      return <CateringDemo brandName={settings.brandName} />;
    case "mini-erp":
      return <MiniErpDemo brandName={settings.brandName} />;
    case "approval":
      return <ApprovalDemo brandName={settings.brandName} />;
    case "quran-learning":
      return <QuranDemo brandName={settings.brandName} />;
    default:
      notFound();
  }
}
