import {FastCommentsCommentWidgetConfig, FastCommentsSSOUserData} from "fastcomments-typescript";
import {ScriptLoader} from "./script-loader";
import {FastCommentsWidgetBase} from "./widget-base";

interface OpenProfileOptions {
  userId: string
}

interface CommentWidgetInstance {
  destroy: Function,
  update: Function,
  updateUser: (user: FastCommentsSSOUserData) => void,
  openProfile: (options: OpenProfileOptions) => void
}

export class FastCommentsCommentWidget extends FastCommentsWidgetBase<FastCommentsCommentWidgetConfig, CommentWidgetInstance> {

  static widgetLoader: ScriptLoader = new ScriptLoader();

  protected readonly definition = {
    globalName: 'FastCommentsUI',
    scriptName: 'embed-v2',
    scriptId: 'fastcomments-widget-script',
    idPrefix: 'fastcomments-widget',
    errorMessage: 'Oh no! The comments section could not be loaded.',
    loader: FastCommentsCommentWidget.widgetLoader
  };

  protected updateDarkMode() {
    this.lastWidgetInstance = this.lastWidgetInstance!.update(this.getConfig());
    return true;
  }
}
