import React from 'react';
import type { BerryType, ToolType } from '../game/types';

export const BerrySvg: React.FC<{ type: BerryType; size?: number }> = ({
  type,
  size = 22,
}) => {
  if (type === 'oran') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {/* Leaf Crown */}
        <rect x="6" y="1" width="4" height="1" fill="#1B1410" />
        <rect x="5" y="2" width="6" height="1" fill="#4CA86B" />
        <rect x="7" y="1" width="2" height="1" fill="#82E398" />
        {/* Dark Pixel Outline */}
        <rect x="5" y="3" width="6" height="1" fill="#1B1410" />
        <rect x="3" y="4" width="2" height="1" fill="#1B1410" />
        <rect x="11" y="4" width="2" height="1" fill="#1B1410" />
        <rect x="2" y="5" width="1" height="6" fill="#1B1410" />
        <rect x="13" y="5" width="1" height="6" fill="#1B1410" />
        <rect x="3" y="11" width="2" height="1" fill="#1B1410" />
        <rect x="11" y="11" width="2" height="1" fill="#1B1410" />
        <rect x="5" y="12" width="6" height="1" fill="#1B1410" />
        {/* Oran Blue Fill */}
        <rect x="5" y="4" width="6" height="8" fill="#4685E8" />
        <rect x="3" y="5" width="2" height="6" fill="#4685E8" />
        <rect x="11" y="5" width="2" height="6" fill="#4685E8" />
        {/* Shade & Highlights */}
        <rect x="5" y="11" width="6" height="1" fill="#2959B0" />
        <rect x="10" y="9" width="2" height="2" fill="#2959B0" />
        <rect x="4" y="6" width="2" height="2" fill="#9BC5FF" />
        <rect x="5" y="5" width="2" height="1" fill="#FFFFFF" />
        {/* Dimple Spots */}
        <rect x="7" y="9" width="1" height="1" fill="#244B96" />
        <rect x="9" y="8" width="1" height="1" fill="#244B96" />
      </svg>
    );
  }
  if (type === 'pecha') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {/* Leaf Crown */}
        <rect x="6" y="1" width="4" height="1" fill="#1B1410" />
        <rect x="5" y="2" width="6" height="1" fill="#5AC97B" />
        <rect x="7" y="1" width="2" height="1" fill="#96F0AD" />
        {/* Heart-Peach Outline */}
        <rect x="4" y="3" width="3" height="1" fill="#1B1410" />
        <rect x="9" y="3" width="3" height="1" fill="#1B1410" />
        <rect x="7" y="4" width="2" height="1" fill="#1B1410" />
        <rect x="3" y="4" width="1" height="1" fill="#1B1410" />
        <rect x="12" y="4" width="1" height="1" fill="#1B1410" />
        <rect x="2" y="5" width="1" height="4" fill="#1B1410" />
        <rect x="13" y="5" width="1" height="4" fill="#1B1410" />
        <rect x="3" y="9" width="1" height="2" fill="#1B1410" />
        <rect x="12" y="9" width="1" height="2" fill="#1B1410" />
        <rect x="4" y="11" width="2" height="1" fill="#1B1410" />
        <rect x="10" y="11" width="2" height="1" fill="#1B1410" />
        <rect x="6" y="12" width="4" height="1" fill="#1B1410" />
        <rect x="7" y="13" width="2" height="1" fill="#1B1410" />
        {/* Pink Pecha Fill */}
        <rect x="4" y="4" width="3" height="7" fill="#F080A8" />
        <rect x="9" y="4" width="3" height="7" fill="#F080A8" />
        <rect x="7" y="5" width="2" height="7" fill="#F080A8" />
        <rect x="3" y="5" width="1" height="4" fill="#F080A8" />
        <rect x="12" y="5" width="1" height="4" fill="#F080A8" />
        <rect x="6" y="11" width="4" height="1" fill="#C44D79" />
        <rect x="7" y="12" width="2" height="1" fill="#C44D79" />
        <rect x="11" y="8" width="1" height="2" fill="#C44D79" />
        {/* Highlights */}
        <rect x="4" y="5" width="2" height="2" fill="#FFC9DC" />
        <rect x="5" y="5" width="1" height="1" fill="#FFFFFF" />
      </svg>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {/* Leaf Crown */}
      <rect x="6" y="1" width="4" height="1" fill="#1B1410" />
      <rect x="5" y="2" width="6" height="1" fill="#4EA864" />
      <rect x="7" y="1" width="2" height="1" fill="#86E39A" />
      {/* Pear-shaped Sitrus Outline */}
      <rect x="6" y="3" width="4" height="1" fill="#1B1410" />
      <rect x="5" y="4" width="1" height="2" fill="#1B1410" />
      <rect x="10" y="4" width="1" height="2" fill="#1B1410" />
      <rect x="4" y="6" width="1" height="1" fill="#1B1410" />
      <rect x="11" y="6" width="1" height="1" fill="#1B1410" />
      <rect x="3" y="7" width="1" height="4" fill="#1B1410" />
      <rect x="12" y="7" width="1" height="4" fill="#1B1410" />
      <rect x="4" y="11" width="2" height="1" fill="#1B1410" />
      <rect x="10" y="11" width="2" height="1" fill="#1B1410" />
      <rect x="6" y="12" width="4" height="1" fill="#1B1410" />
      {/* Golden Sitrus Fill */}
      <rect x="6" y="4" width="4" height="8" fill="#F2C029" />
      <rect x="5" y="6" width="6" height="5" fill="#F2C029" />
      <rect x="4" y="7" width="8" height="4" fill="#F2C029" />
      {/* Shade & Highlights */}
      <rect x="6" y="11" width="4" height="1" fill="#C48E10" />
      <rect x="10" y="9" width="2" height="2" fill="#C48E10" />
      <rect x="5" y="7" width="2" height="2" fill="#FFF2A6" />
      <rect x="6" y="5" width="1" height="1" fill="#FFFFFF" />
    </svg>
  );
};

export const PixelToolSvg: React.FC<{ tool: ToolType; size?: number }> = ({
  tool,
  size = 46,
}) => {
  if (tool === 'wailmer_pail') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {/* Top Handle */}
        <rect x="9" y="4" width="6" height="1" fill="#1B1410" />
        <rect x="8" y="5" width="1" height="3" fill="#1B1410" />
        <rect x="15" y="5" width="1" height="3" fill="#1B1410" />
        <rect x="9" y="5" width="6" height="1" fill="#6BA8EE" />
        {/* Spout */}
        <rect x="2" y="10" width="2" height="2" fill="#1B1410" />
        <rect x="3" y="11" width="3" height="2" fill="#3B82D6" />
        <rect x="4" y="13" width="2" height="1" fill="#1B1410" />
        {/* Body Outline */}
        <rect x="7" y="7" width="10" height="1" fill="#1B1410" />
        <rect x="5" y="8" width="2" height="1" fill="#1B1410" />
        <rect x="17" y="8" width="2" height="1" fill="#1B1410" />
        <rect x="4" y="9" width="1" height="7" fill="#1B1410" />
        <rect x="19" y="9" width="1" height="7" fill="#1B1410" />
        <rect x="5" y="16" width="2" height="2" fill="#1B1410" />
        <rect x="17" y="16" width="2" height="2" fill="#1B1410" />
        <rect x="7" y="18" width="10" height="1" fill="#1B1410" />
        {/* Blue Wailmer Fill */}
        <rect x="7" y="8" width="10" height="6" fill="#3E87DE" />
        <rect x="5" y="9" width="14" height="5" fill="#3E87DE" />
        <rect x="7" y="8" width="6" height="2" fill="#7AC0FF" />
        {/* Cream Striped Belly */}
        <rect x="5" y="14" width="14" height="2" fill="#FFF2CE" />
        <rect x="7" y="16" width="10" height="2" fill="#F2DCA6" />
        <rect x="8" y="15" width="1" height="2" fill="#C49A52" />
        <rect x="12" y="15" width="1" height="2" fill="#C49A52" />
        <rect x="16" y="15" width="1" height="2" fill="#C49A52" />
        {/* Eyes */}
        <rect x="8" y="11" width="1" height="2" fill="#1B1410" />
        <rect x="14" y="11" width="1" height="2" fill="#1B1410" />
        {/* Tail Fin */}
        <rect x="20" y="10" width="2" height="3" fill="#3E87DE" />
        <rect x="21" y="9" width="1" height="1" fill="#1B1410" />
        <rect x="22" y="10" width="1" height="3" fill="#1B1410" />
        <rect x="20" y="13" width="2" height="1" fill="#1B1410" />
      </svg>
    );
  }
  if (tool === 'harvest_basket') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {/* Arch Handle */}
        <rect x="8" y="3" width="8" height="1" fill="#1B1410" />
        <rect x="7" y="4" width="1" height="5" fill="#1B1410" />
        <rect x="16" y="4" width="1" height="5" fill="#1B1410" />
        <rect x="8" y="4" width="8" height="1" fill="#B57439" />
        {/* Rim Outline & Fill */}
        <rect x="4" y="9" width="16" height="1" fill="#1B1410" />
        <rect x="3" y="10" width="1" height="2" fill="#1B1410" />
        <rect x="20" y="10" width="1" height="2" fill="#1B1410" />
        <rect x="4" y="10" width="16" height="2" fill="#E3A55B" />
        <rect x="5" y="10" width="12" height="1" fill="#F6C885" />
        <rect x="4" y="12" width="16" height="1" fill="#1B1410" />
        {/* Woven Body */}
        <rect x="5" y="13" width="14" height="6" fill="#C4813F" />
        <rect x="6" y="19" width="12" height="1" fill="#9E5E24" />
        <rect x="4" y="13" width="1" height="6" fill="#1B1410" />
        <rect x="19" y="13" width="1" height="6" fill="#1B1410" />
        <rect x="5" y="19" width="1" height="1" fill="#1B1410" />
        <rect x="18" y="19" width="1" height="1" fill="#1B1410" />
        <rect x="6" y="20" width="12" height="1" fill="#1B1410" />
        {/* Basket Weave Highlights */}
        <rect x="7" y="14" width="2" height="1" fill="#E9AE68" />
        <rect x="11" y="14" width="2" height="1" fill="#E9AE68" />
        <rect x="15" y="14" width="2" height="1" fill="#E9AE68" />
        <rect x="9" y="16" width="2" height="1" fill="#E9AE68" />
        <rect x="13" y="16" width="2" height="1" fill="#E9AE68" />
        <rect x="7" y="18" width="2" height="1" fill="#9E5E24" />
        <rect x="11" y="18" width="2" height="1" fill="#9E5E24" />
        <rect x="15" y="18" width="2" height="1" fill="#9E5E24" />
      </svg>
    );
  }
  if (tool === 'garden_rake') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {/* Diagonal Wooden Handle */}
        <rect x="4" y="19" width="2" height="2" fill="#1B1410" />
        <rect x="5" y="18" width="2" height="2" fill="#A66A38" />
        <rect x="6" y="17" width="2" height="2" fill="#1B1410" />
        <rect x="7" y="16" width="2" height="2" fill="#C4834A" />
        <rect x="8" y="15" width="2" height="2" fill="#A66A38" />
        <rect x="9" y="14" width="2" height="2" fill="#C4834A" />
        <rect x="10" y="13" width="2" height="2" fill="#A66A38" />
        <rect x="11" y="12" width="2" height="2" fill="#C4834A" />
        <rect x="12" y="11" width="2" height="2" fill="#1B1410" />
        {/* Green Rake Head Bar */}
        <rect x="10" y="5" width="2" height="2" fill="#1B1410" />
        <rect x="11" y="6" width="2" height="2" fill="#4CA86B" />
        <rect x="12" y="7" width="2" height="2" fill="#6FD18E" />
        <rect x="13" y="8" width="2" height="2" fill="#4CA86B" />
        <rect x="14" y="9" width="2" height="2" fill="#6FD18E" />
        <rect x="15" y="10" width="2" height="2" fill="#4CA86B" />
        <rect x="16" y="11" width="2" height="2" fill="#1B1410" />
        {/* Rake Tines */}
        <rect x="12" y="3" width="1" height="3" fill="#1B1410" />
        <rect x="14" y="4" width="1" height="3" fill="#1B1410" />
        <rect x="16" y="6" width="1" height="3" fill="#1B1410" />
        <rect x="18" y="8" width="1" height="3" fill="#1B1410" />
        <rect x="19" y="10" width="1" height="2" fill="#1B1410" />
      </svg>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {/* Golden Whistle */}
      <rect x="8" y="5" width="7" height="1" fill="#1B1410" />
      <rect x="7" y="6" width="1" height="2" fill="#1B1410" />
      <rect x="15" y="6" width="2" height="2" fill="#1B1410" />
      <rect x="6" y="8" width="1" height="8" fill="#1B1410" />
      <rect x="17" y="8" width="1" height="6" fill="#1B1410" />
      <rect x="7" y="16" width="3" height="2" fill="#1B1410" />
      <rect x="10" y="17" width="4" height="1" fill="#1B1410" />
      <rect x="14" y="14" width="3" height="3" fill="#1B1410" />
      {/* Brass Fill */}
      <rect x="8" y="6" width="7" height="10" fill="#E8AE42" />
      <rect x="7" y="8" width="10" height="6" fill="#E8AE42" />
      <rect x="9" y="7" width="4" height="2" fill="#FFE484" />
      <rect x="8" y="11" width="3" height="3" fill="#B87A1D" />
      {/* Mouthpiece Slot */}
      <rect x="10" y="14" width="4" height="2" fill="#C98A24" />
      <rect x="12" y="15" width="2" height="2" fill="#8C5814" />
      {/* Side Sound Hole */}
      <rect x="10" y="9" width="2" height="2" fill="#1B1410" />
    </svg>
  );
};

export const ToolSvg: React.FC<{ tool: ToolType; size?: number }> = ({
  tool,
  size = 26,
}) => <PixelToolSvg tool={tool} size={size} />;

export const MiniPokeBallIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 18,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 14 14"
    shapeRendering="crispEdges"
    className={className}
    aria-hidden="true"
  >
    <rect x="4" y="1" width="6" height="1" fill="#1B1410" />
    <rect x="2" y="2" width="2" height="1" fill="#1B1410" />
    <rect x="10" y="2" width="2" height="1" fill="#1B1410" />
    <rect x="1" y="3" width="1" height="8" fill="#1B1410" />
    <rect x="12" y="3" width="1" height="8" fill="#1B1410" />
    <rect x="2" y="11" width="2" height="1" fill="#1B1410" />
    <rect x="10" y="11" width="2" height="1" fill="#1B1410" />
    <rect x="4" y="12" width="6" height="1" fill="#1B1410" />
    <rect x="4" y="2" width="6" height="4" fill="#E8483E" />
    <rect x="2" y="3" width="2" height="3" fill="#E8483E" />
    <rect x="10" y="3" width="2" height="3" fill="#E8483E" />
    <rect x="4" y="3" width="2" height="1" fill="#FF948A" />
    <rect x="2" y="6" width="10" height="2" fill="#1B1410" />
    <rect x="2" y="8" width="2" height="3" fill="#FFFDF7" />
    <rect x="10" y="8" width="2" height="3" fill="#FFFDF7" />
    <rect x="4" y="8" width="6" height="4" fill="#FFFDF7" />
    <rect x="6" y="6" width="2" height="2" fill="#FFFDF7" />
  </svg>
);

export const MiniSparkleStarIcon: React.FC<{
  size?: number;
  className?: string;
  color?: string;
}> = ({ size = 18, className = '', color = '#FFD447' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 12 12"
    shapeRendering="crispEdges"
    className={className}
    aria-hidden="true"
  >
    <rect x="5" y="0" width="2" height="1" fill="#1B1410" />
    <rect x="5" y="11" width="2" height="1" fill="#1B1410" />
    <rect x="0" y="5" width="1" height="2" fill="#1B1410" />
    <rect x="11" y="5" width="1" height="2" fill="#1B1410" />
    <rect x="4" y="2" width="1" height="2" fill="#1B1410" />
    <rect x="7" y="2" width="1" height="2" fill="#1B1410" />
    <rect x="4" y="8" width="1" height="2" fill="#1B1410" />
    <rect x="7" y="8" width="1" height="2" fill="#1B1410" />
    <rect x="2" y="4" width="2" height="1" fill="#1B1410" />
    <rect x="8" y="4" width="2" height="1" fill="#1B1410" />
    <rect x="2" y="7" width="2" height="1" fill="#1B1410" />
    <rect x="8" y="7" width="2" height="1" fill="#1B1410" />
    <rect x="5" y="1" width="2" height="10" fill={color} />
    <rect x="1" y="5" width="10" height="2" fill={color} />
    <rect x="4" y="4" width="4" height="4" fill={color} />
    <rect x="5" y="5" width="2" height="2" fill="#FFFFFF" />
  </svg>
);

export const MiniBerryLeafIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 18,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 14 14"
    shapeRendering="crispEdges"
    className={className}
    aria-hidden="true"
  >
    <rect x="6" y="2" width="5" height="1" fill="#1B1410" />
    <rect x="4" y="3" width="2" height="1" fill="#1B1410" />
    <rect x="11" y="3" width="1" height="4" fill="#1B1410" />
    <rect x="3" y="4" width="1" height="2" fill="#1B1410" />
    <rect x="2" y="6" width="1" height="4" fill="#1B1410" />
    <rect x="10" y="7" width="1" height="2" fill="#1B1410" />
    <rect x="8" y="9" width="2" height="1" fill="#1B1410" />
    <rect x="3" y="10" width="5" height="1" fill="#1B1410" />
    <rect x="1" y="10" width="2" height="2" fill="#1B1410" />
    <rect x="4" y="4" width="7" height="5" fill="#5AC97B" />
    <rect x="6" y="3" width="5" height="2" fill="#5AC97B" />
    <rect x="3" y="6" width="5" height="4" fill="#5AC97B" />
    <rect x="6" y="4" width="3" height="2" fill="#92EE9F" />
    <rect x="4" y="8" width="2" height="1" fill="#2D6A4F" />
    <rect x="6" y="6" width="2" height="2" fill="#2D6A4F" />
  </svg>
);

export const TitleLockupSvg: React.FC = () => (
  <div className="flex flex-col items-center select-none" role="img" aria-label="Berry Master Farm Co-op Berkebun Berry">
    {/* Top Pixel Sparkles & Arcade Title */}
    <div className="flex items-center gap-2 sm:gap-3">
      <MiniSparkleStarIcon size={16} color="#FFE26A" />
      <h1 className="font-pixel text-center text-xl sm:text-3xl font-bold leading-tight tracking-tight drop-shadow-[2px_3px_0_#1B1410]">
        <span className="text-[#3586E8]">Berry </span>
        <span className="text-[#EC5D69]">Master </span>
        <span className="text-[#34A85E]">Farm </span>
        <span className="text-[#F4A825]">Co-op</span>
      </h1>
      <MiniSparkleStarIcon size={16} color="#FFE26A" />
    </div>

    {/* Emerald-Gold Stepped Pixel Banner Plaque */}
    <div className="relative mt-2 inline-flex items-center gap-2.5 border-[3px] border-[#1B1410] bg-[#2D6B4F] px-5 py-1.5 shadow-[inset_0_0_0_2px_#E6C25A,0_4px_0_#1B1410]">
      <span className="h-2 w-2 border border-[#1B1410] bg-[#FCE588]" aria-hidden="true" />
      <span className="font-pixel text-xs sm:text-sm font-bold tracking-[0.2em] text-[#FFF9E6] drop-shadow-[1px_1px_0_#14291E]">
        BERKEBUN BERRY
      </span>
      <span className="h-2 w-2 border border-[#1B1410] bg-[#FCE588]" aria-hidden="true" />
    </div>
  </div>
);
