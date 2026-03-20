export function getQuestionTypeLabel(type: string): string {
  switch (type) {
    case "single_choice":
    case "single":
      return "单选题";
    case "multiple_choice":
    case "multiple":
      return "多选题";
    case "true_false":
      return "判断题";
    case "short_answer":
      return "简答题";
    default:
      return "未知题型";
  }
}

export function isMultipleChoice(type: string): boolean {
  return type === "multiple_choice" || type === "multiple";
}
