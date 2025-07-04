import React, { useEffect, useMemo } from "react";
import { Tree } from "react-d3-tree";
import { useMindmapStore } from "@/hooks/useMindmapStore";
import type { TreeNodeDatum, Orientation } from "react-d3-tree";
import type { TreeNode } from "@/types/mindmapTypes";
import type { Atom } from "@/types/atom";

interface CustomNodeDatum extends TreeNodeDatum {
  id: string;
  name: string;
  icon?: string;
  description?: string;
  ParentAtomId?: string;
  nodeRef: Atom;
  __rd3t: {
    id: string;
    depth: number;
    collapsed: boolean;
  };
}

interface MindmapTreeProps {
  treeData: TreeNode[];
  onNodeClick: (node: TreeNode) => void;
}

const colorsByDepth = [
  "#FFB7C3", // hồng pastel
  "#A0D2EB", // xanh da trời
  "#B0F2B6", // xanh mintt
  "#FFF5BA", // vàng nhạt
  "#C3B1E1", // tím nhạt
];

const getNodeColorByDepth = (depth: number) => {
  return colorsByDepth[Math.min(depth, colorsByDepth.length - 1)];
};

let lastTreeInstance: { zoomToFit: () => void } | null = null;

export default function MindmapTree({
  treeData,
  onNodeClick,
}: MindmapTreeProps) {
  const orientation = useMindmapStore((state) => state.orientation);
  // const theme = useMindmapStore((state) => state.theme);
  const setTooltip = useMindmapStore((state) => state.setTooltip);

  const triggerZoomToFit = useMindmapStore((state) => state.triggerZoomToFit);
  const setTriggerZoomToFit = useMindmapStore(
    (state) => state.setTriggerZoomToFit
  );

  const treeKey = useMemo(() => Date.now(), [treeData]);
  useEffect(() => {
    if (triggerZoomToFit && lastTreeInstance?.zoomToFit) {
      console.log("zooming...");
      lastTreeInstance.zoomToFit();
      setTriggerZoomToFit();
    }
  }, [triggerZoomToFit, setTriggerZoomToFit]);

  const handleMouseOver = (
    nodeDatum: CustomNodeDatum,
    event: React.MouseEvent<SVGGElement, MouseEvent>
  ) => {
    const description = nodeDatum.nodeRef.description;
    const content = `📌 ${nodeDatum.name}${
      description ? "\n📝 " + description : ""
    }`;
    const position = { x: event.clientX, y: event.clientY };
    setTooltip(content, position);
  };

  const handleMouseOut = () => {
    setTooltip(null, null);
  };

  return (
    <Tree
      key={treeKey}
      ref={(instance) => {
        if (
          instance &&
          typeof instance === "object" &&
          "zoomToFit" in instance
        ) {
          lastTreeInstance = instance as { zoomToFit: () => void };
        }
      }}
      data={treeData}
      orientation={orientation as Orientation}
      zoomable
      collapsible
      translate={{ x: window.innerWidth / 2, y: 100 }}
      scaleExtent={{ min: 0.3, max: 2 }}
      separation={{ siblings: 1.5, nonSiblings: 2 }}
      pathFunc="elbow"
      enableLegacyTransitions
      transitionDuration={300}
      renderCustomNodeElement={({ nodeDatum }) => {
        const customNode = nodeDatum as CustomNodeDatum;
        const depth = customNode.__rd3t?.depth ?? 0;
        const fillColor = getNodeColorByDepth(depth);

        const labelLength = customNode.name?.length || 0;
        const width = Math.min(Math.max(labelLength * 8 + 40, 80), 200);
        const height = 60;

        return (
          <g
            onClick={() => onNodeClick(customNode as unknown as TreeNode)}
            onMouseOver={(e) => handleMouseOver(customNode, e)}
            onMouseOut={handleMouseOut}
          >
            <foreignObject
              width={width}
              height={height}
              x={-width / 2}
              y={-height / 2}
            >
              <div
                className="group flex flex-col items-center justify-center w-full h-full rounded-xl border border-gray-300 text-center px-2 py-1 transition transform hover:scale-105 hover:shadow-lg cursor-pointer"
                style={{ backgroundColor: fillColor }}
              >
                <div className="text-xl">{customNode.icon || "🧠"}</div>
                <div className="text-xs font-semibold whitespace-normal break-words max-w-[160px]">
                  {customNode.name}
                </div>
              </div>
            </foreignObject>
          </g>
        );
      }}
    />
  );
}
