import { Tab, TabList, TabPanel, Tabs } from '@/components/tabs'
import { PageHeader } from '@/components/ui'
import { AsyncDemos } from './async-demos'
import { CompositionDemos } from './composition-demos'
import { StateDemos } from './state-demos'

export function Component() {
  return (
    <>
      <PageHeader title="React features" description="Small, isolated examples of the core React 19 APIs." />
      <Tabs defaultTab="state">
        <TabList label="React feature groups">
          <Tab id="state">State and refs</Tab>
          <Tab id="async">Async and concurrent</Tab>
          <Tab id="composition">Composition</Tab>
        </TabList>
        <TabPanel id="state"><StateDemos /></TabPanel>
        <TabPanel id="async"><AsyncDemos /></TabPanel>
        <TabPanel id="composition"><CompositionDemos /></TabPanel>
      </Tabs>
    </>
  )
}
