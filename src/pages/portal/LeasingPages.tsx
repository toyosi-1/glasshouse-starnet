import LeaseWorkspace from './LeaseWorkspace';

export function LeaseRegistry({ allSites = false }: { allSites?: boolean }) {
  return <LeaseWorkspace allSites={allSites} />;
}

export function StackingPlan({ allSites = false }: { allSites?: boolean }) {
  return <LeaseWorkspace allSites={allSites} initialView="overview" />;
}
