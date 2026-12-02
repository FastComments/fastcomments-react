import {FastCommentsCommentCountConfig} from "fastcomments-typescript";
import {ScriptLoader} from "./script-loader";
import {FastCommentsWidgetBase} from "./widget-base";

interface CommentCountWidgetInstance {
  destroy: Function,
  update: Function
}

export class FastCommentsCommentCountWidget extends FastCommentsWidgetBase<FastCommentsCommentCountConfig, CommentCountWidgetInstance> {

  static widgetLoader: ScriptLoader = new ScriptLoader();

  protected readonly definition = {
    globalName: 'FastCommentsCommentCount',
    scriptName: 'widget-comment-count',
    scriptId: 'fastcomments-count-widget-script',
    idPrefix: 'fastcomments-count-widget',
    errorMessage: 'Oh no! The comment count could not be loaded.',
    loader: FastCommentsCommentCountWidget.widgetLoader
  };
}
