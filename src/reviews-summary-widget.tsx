import {ScriptLoader} from "./script-loader";
import {FastCommentsWidgetBase} from "./widget-base";

interface ReviewsSummaryWidgetInstance {
  close: Function
}

export interface FastCommentsReviewsSummaryWidgetProps {
  /** Id that represents you as a customer. */
  tenantId: string
  /** Id that represents the page, if you don't want to tie comments to the page url. Could be a URL or an ID (like an article id). */
  urlId?: string
  /** The region your account is in. If your account was created via fastcomments.com, you can leave this undefined. EU customers will want to set it to 'eu'. Does not apply to VanillaJS widget. */
  region?: 'eu';
}

export class FastCommentsReviewsSummaryWidget extends FastCommentsWidgetBase<FastCommentsReviewsSummaryWidgetProps, ReviewsSummaryWidgetInstance> {

  static widgetLoader: ScriptLoader = new ScriptLoader();

  protected readonly definition = {
    globalName: 'FastCommentsReviewsSummaryWidget',
    scriptName: 'embed-reviews-summary',
    scriptId: 'fastcomments-rs-widget-script',
    idPrefix: 'fastcomments-rs-widget',
    errorMessage: 'Oh no! The reviews summary could not be loaded.',
    loader: FastCommentsReviewsSummaryWidget.widgetLoader
  };
}
