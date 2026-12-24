import NominationHero from "./NominationHero";
import NominationForm from "./NominationForm";
import NominationSidebar from "./NominationSidebar";
import { useEventInfo } from "@/hooks/useEventInfo";

const NominationFormPage = () => {
  const eventInfo = useEventInfo();
  return (
  <div className="min-h-screen bg-[#f4f7f9]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>

    {/* Hero */}
    <NominationHero />

    {/* Main Content */}
    <section id="nomination-form" className="py-6">
      <div className="max-w-[1400px] mx-auto px-6 md:px-12">
        <div className="flex flex-col lg:flex-row gap-5 items-start">

          {/* Left — Form */}
          <div className="flex-1 min-w-0">
            <NominationForm />
          </div>

          {/* Right — Sidebar sticky */}
          <div className="w-full lg:w-[340px] shrink-0 lg:sticky lg:top-4">
            <NominationSidebar />
          </div>

        </div>
      </div>
    </section>

    {/* Footer strip */}
    <div className="border-t border-slate-200 py-6 text-center">
      <p className="text-slate-400 text-[11px] font-semibold uppercase tracking-widest">
        {eventInfo.edition} IHWE • Namo Gange Global Health Excellence Awards {eventInfo.year}
      </p>
    </div>

  </div>
  );
};

export default NominationFormPage;
