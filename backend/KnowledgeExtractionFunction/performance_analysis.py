#!/usr/bin/env python3
"""
Performance Analysis: Quality Improvements Impact Assessment
"""

import json
import time
import os
import sys

# Add the current directory to Python path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from lambda_function import lambda_handler

def analyze_performance_impact():
    """Analyze performance impact of quality improvements"""
    
    print("📊 PERFORMANCE IMPACT ANALYSIS")
    print("=" * 80)
    
    # Test cases with different content lengths
    test_cases = [
        {
            "name": "Lightning-Fast (Short Content)",
            "content": """Đất nước Việt Nam thân yêu của chúng ta là một dải đất hình chữ S uốn lượn bên bờ Thái Bình Dương, mang trong mình vẻ đẹp thiên nhiên hùng vĩ và nền văn hóa độc đáo.""",
            "target_time": 2.0,
            "mode": "lightning"
        },
        {
            "name": "Medium Content",
            "content": """Đất nước Việt Nam thân yêu của chúng ta là một dải đất hình chữ S uốn lượn bên bờ Thái Bình Dương, mang trong mình vẻ đẹp thiên nhiên hùng vĩ và nền văn hóa độc đáo. Từ những dãy núi cao chót vót phía Bắc đến những cánh đồng lúa bát ngát miền Trung và vùng đồng bằng sông Cửu Long phì nhiêu phía Nam, mỗi vùng miền đều có những nét đẹp riêng biệt, tạo nên một bức tranh đa sắc màu tuyệt vời. Miền Bắc với khí hậu bốn mùa rõ rệt đã tạo nên những cảnh quan thiên nhiên thơ mộng như Vịnh Hạ Long với hàng nghìn hòn đảo đá vôi kỳ thú, Sa Pa với những thửa ruộng bậc thang xanh mướt, hay Hà Nội với những con phố cổ kính mang đậm dấu ấn lịch sử.""",
            "target_time": 8.0,
            "mode": "aggressive"
        }
    ]
    
    results = []
    
    for test_case in test_cases:
        print(f"\n🧪 TESTING: {test_case['name']}")
        print(f"📖 Content Length: {len(test_case['content']):,} characters")
        print(f"🎯 Target Time: {test_case['target_time']}s")
        print("-" * 60)
        
        # Prepare the Lambda event
        event = {
            'body': json.dumps({
                'content': test_case['content'],
                'api_key': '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'
            })
        }
        
        context = type('Context', (), {
            'aws_request_id': 'test-request-id',
            'get_remaining_time_in_millis': lambda: 300000
        })()
        
        # Run test
        start_time = time.time()
        try:
            response = lambda_handler(event, context)
            processing_time = time.time() - start_time
            
            if response['statusCode'] == 200:
                result = json.loads(response['body'])
                atoms = result.get('ExtractedAtoms', result.get('atoms', []))
                
                # Analyze quality
                quality_score = analyze_quality(atoms)
                
                # Performance metrics
                performance_ratio = processing_time / test_case['target_time']
                performance_status = "✅ MEETS TARGET" if performance_ratio <= 1.0 else f"❌ EXCEEDS by {performance_ratio:.1f}x"
                
                test_result = {
                    'name': test_case['name'],
                    'content_length': len(test_case['content']),
                    'target_time': test_case['target_time'],
                    'actual_time': processing_time,
                    'performance_ratio': performance_ratio,
                    'performance_status': performance_status,
                    'atoms_count': len(atoms),
                    'quality_score': quality_score,
                    'success': True
                }
                
                print(f"⏱️  Processing Time: {processing_time:.2f}s")
                print(f"📊 Performance Ratio: {performance_ratio:.1f}x target")
                print(f"🎯 Status: {performance_status}")
                print(f"📝 Atoms Extracted: {len(atoms)}")
                print(f"🏆 Quality Score: {quality_score:.1f}/5.0")
                
                # Show sample atom quality
                if atoms:
                    sample_atom = atoms[0]
                    title = sample_atom.get('Title', sample_atom.get('title', 'No title'))
                    importance = sample_atom.get('ImportanceScore', sample_atom.get('importance', 'N/A'))
                    difficulty = sample_atom.get('DifficultyScore', sample_atom.get('difficulty', 'N/A'))
                    
                    print(f"📋 Sample Atom:")
                    print(f"   Title: {title}")
                    print(f"   Importance: {importance}")
                    print(f"   Difficulty: {difficulty}")
                
            else:
                test_result = {
                    'name': test_case['name'],
                    'content_length': len(test_case['content']),
                    'target_time': test_case['target_time'],
                    'actual_time': processing_time,
                    'performance_ratio': float('inf'),
                    'performance_status': "❌ FAILED",
                    'atoms_count': 0,
                    'quality_score': 0.0,
                    'success': False,
                    'error': response.get('body', 'Unknown error')
                }
                
                print(f"❌ FAILED: {response.get('body', 'Unknown error')}")
                
        except Exception as e:
            processing_time = time.time() - start_time
            test_result = {
                'name': test_case['name'],
                'content_length': len(test_case['content']),
                'target_time': test_case['target_time'],
                'actual_time': processing_time,
                'performance_ratio': float('inf'),
                'performance_status': "💥 EXCEPTION",
                'atoms_count': 0,
                'quality_score': 0.0,
                'success': False,
                'error': str(e)
            }
            
            print(f"💥 EXCEPTION: {e}")
        
        results.append(test_result)
    
    return results

def analyze_quality(atoms):
    """Analyze the quality of extracted atoms"""
    if not atoms:
        return 0.0
    
    quality_score = 0.0
    total_checks = 0
    
    for atom in atoms:
        # Check title quality
        title = atom.get('Title', atom.get('title', ''))
        if title and not any(generic in title.lower() for generic in ['điểm học', 'learning point', 'concept']):
            quality_score += 1.0
        total_checks += 1.0
        
        # Check dynamic scoring
        importance = atom.get('ImportanceScore', atom.get('importance', 3.0))
        difficulty = atom.get('DifficultyScore', atom.get('difficulty', 3.0))
        if importance != 3.0 or difficulty != 3.0:
            quality_score += 1.0
        total_checks += 1.0
        
        # Check content completeness
        content = atom.get('Content', atom.get('content', ''))
        if content and len(content) > 50:
            quality_score += 1.0
        total_checks += 1.0
        
        # Check tags
        tags = atom.get('Tags', atom.get('tags', []))
        if tags and len(tags) > 0:
            quality_score += 1.0
        total_checks += 1.0
    
    return (quality_score / total_checks) * 5.0 if total_checks > 0 else 0.0

def generate_performance_report(results):
    """Generate comprehensive performance report"""
    
    print("\n" + "=" * 80)
    print("📈 COMPREHENSIVE PERFORMANCE REPORT")
    print("=" * 80)
    
    # Overall statistics
    successful_tests = [r for r in results if r['success']]
    failed_tests = [r for r in results if not r['success']]
    
    print(f"\n📊 OVERALL STATISTICS:")
    print(f"   • Total Tests: {len(results)}")
    print(f"   • Successful: {len(successful_tests)}")
    print(f"   • Failed: {len(failed_tests)}")
    
    if successful_tests:
        avg_performance_ratio = sum(r['performance_ratio'] for r in successful_tests) / len(successful_tests)
        avg_quality_score = sum(r['quality_score'] for r in successful_tests) / len(successful_tests)
        
        print(f"   • Average Performance Ratio: {avg_performance_ratio:.1f}x target")
        print(f"   • Average Quality Score: {avg_quality_score:.1f}/5.0")
        
        # Performance regression analysis
        print(f"\n🔍 PERFORMANCE REGRESSION ANALYSIS:")
        for result in successful_tests:
            regression = (result['performance_ratio'] - 1.0) * 100
            if regression > 0:
                print(f"   • {result['name']}: {regression:.0f}% slower than target")
            else:
                print(f"   • {result['name']}: {abs(regression):.0f}% faster than target")
        
        # Quality vs Performance trade-off
        print(f"\n⚖️  QUALITY vs PERFORMANCE TRADE-OFF:")
        for result in successful_tests:
            efficiency = result['quality_score'] / result['performance_ratio']
            print(f"   • {result['name']}: Quality/Speed Ratio = {efficiency:.2f}")
    
    # Recommendations
    print(f"\n💡 OPTIMIZATION RECOMMENDATIONS:")
    
    # Identify bottlenecks
    slow_tests = [r for r in successful_tests if r['performance_ratio'] > 1.5]
    if slow_tests:
        print(f"   🐌 PERFORMANCE BOTTLENECKS IDENTIFIED:")
        for test in slow_tests:
            print(f"      - {test['name']}: {test['actual_time']:.1f}s (target: {test['target_time']}s)")
    
    # Quality issues
    low_quality_tests = [r for r in successful_tests if r['quality_score'] < 4.0]
    if low_quality_tests:
        print(f"   📝 QUALITY IMPROVEMENTS NEEDED:")
        for test in low_quality_tests:
            print(f"      - {test['name']}: Quality score {test['quality_score']:.1f}/5.0")
    
    return results

if __name__ == "__main__":
    print("🚀 STARTING PERFORMANCE IMPACT ANALYSIS")
    print("This will test the current system against original performance targets")
    print("=" * 80)
    
    results = analyze_performance_impact()
    generate_performance_report(results)
    
    print("\n🎯 ANALYSIS COMPLETE!")
    print("Use this data to optimize the speed-quality balance.")
