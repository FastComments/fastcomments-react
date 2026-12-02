import {FastCommentsCommentWidgetConfig} from "fastcomments-typescript";
import {ScriptLoader} from "./script-loader";
import {FastCommentsWidgetBase, WidgetConstructor} from "./widget-base";

interface UserActivityFeedWidgetInstance {
  destroy: Function,
  update: Function
}

export interface FastCommentsUserActivityFeedWidgetProps extends FastCommentsCommentWidgetConfig {
  /** With SSO, this will be tenantId + ':' + userId. With Simple SSO this will be tenantId + ':' + userEmail. **/
  userId: string;
}

export class FastCommentsUserActivityFeedWidget extends FastCommentsWidgetBase<FastCommentsUserActivityFeedWidgetProps, UserActivityFeedWidgetInstance> {

  static widgetLoader: ScriptLoader = new ScriptLoader();

  protected readonly definition = {
    globalName: 'FastCommentsUserActivity',
    scriptName: 'embed-user-activity',
    scriptId: 'fastcomments-widget-script',
    idPrefix: 'fastcomments-widget',
    errorMessage: 'Oh no! The comments section could not be loaded.',
    loader: FastCommentsUserActivityFeedWidget.widgetLoader
  };

  protected createInstance(widgetConstructor: WidgetConstructor, element: HTMLElement) {
    // Its own element for each attempt, since a late instance empties the element when it is destroyed.
    const container = document.createElement('div');
    element.replaceChildren(container);
    this.createInstanceWithCallback(widgetConstructor, container);
  }

  protected updateDarkMode() {
    const instance = this.lastWidgetInstance!;
    const updated = instance.update(this.getConfig());
    if (updated === instance) {
      return true;
    }
    // A replacement's own update() does not know about the activity feed config, so it can't be kept.
    this.lastWidgetInstance = updated;
    return false;
  }
}
