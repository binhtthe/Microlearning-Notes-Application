// Kiểu node dùng để render bằng react-d3-tree
export interface TreeNode {
  name: string; // hiển thị title
  attributes: {
    content: string;
    atomId: string;
  };
  children?: TreeNode[];
}
