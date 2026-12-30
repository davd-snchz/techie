import { PublishPreview } from '../../../../feed/publish/preview';
import { over } from '../../../../view';
import { viewAsked } from '../../../../view-asked';
import { opportunityAt } from '../opportunity';

/** The preview of one that is published from its details, over the same view. */
export default async function PublishOpportunityPage({ params }: PageProps<'/opportunities/[id]/publish'>) {
  const own = await opportunityAt(params);
  return <PublishPreview {...own} under={over(await viewAsked(), `/opportunities/${own.opportunity.id}`)} />;
}
