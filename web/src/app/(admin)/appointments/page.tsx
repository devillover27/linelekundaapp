import { RequestsTable } from "@/components/requests-table";
import { Roster } from "@/components/roster";
import { PageHeader } from "@/components/ui";

export default function Appointments() {
  return (
    <>
      <PageHeader title="Doctor Appointments" sub="Assign doctors and confirm time slots"><Roster kind="doctors" /></PageHeader>
      <div className="p-4 sm:p-7"><RequestsTable title="Appointment Requests" kinds={["DOCTOR"]} /></div>
    </>
  );
}
