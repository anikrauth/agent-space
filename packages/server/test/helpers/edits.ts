import { $createParagraphNode, $createTextNode, $getRoot } from "lexical";

export const appendText = (text: string) => () => {
  $getRoot().append($createParagraphNode().append($createTextNode(text)));
};
