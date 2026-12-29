import { PublishPreview } from '../../../../feed/publish/preview';
import { opportunityAt } from '../opportunity';

/** The preview of one that is published from its details, over the Timeline. */
export default async function PublishOpportunityPage({ params }: PageProps<'/opportunities/[id]/publish'>) {
  const own = await opportunityAt(params);
  return <PublishPreview {...own} under={`/opportunities/${own.opportunity.id}`} />;
}
