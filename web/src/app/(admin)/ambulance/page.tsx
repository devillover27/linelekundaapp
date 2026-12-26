import { RequestsTable } from "@/components/requests-table";
import { Roster } from "@/components/roster";
import { PageHeader } from "@/components/ui";

export default function AmbulancePage() {
  return (
    <>
      <PageHeader title="Ambulance Dispatch" sub="Waiting emergencies are always at the top"><Roster kind="ambulances" /></PageHeader>
      <div className="p-4 sm:p-7"><RequestsTable title="Emergency Requests" kinds={["AMBULANCE"]} /></div>
    </>
  );
}
